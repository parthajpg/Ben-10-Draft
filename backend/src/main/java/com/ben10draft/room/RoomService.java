package com.ben10draft.room;

import com.ben10draft.alien.AlienDto;
import com.ben10draft.alien.AlienService;
import com.ben10draft.battle.BattleCalculator;
import com.ben10draft.common.ApiException;
import com.ben10draft.common.Category;
import com.ben10draft.common.MatchState;
import com.ben10draft.draft.DraftEngine;
import com.ben10draft.draft.DraftPoolGenerator;
import com.ben10draft.history.HistoryService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class RoomService {

    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private final SecureRandom random = new SecureRandom();
    private final Map<String, Room> rooms = new ConcurrentHashMap<>();

    private final AlienService alienService;
    private final HistoryService historyService;
    private final int defaultTurnTimeoutSeconds;

    public RoomService(
        AlienService alienService,
        HistoryService historyService,
        @Value("${app.draft.turn-timeout-seconds:30}") int defaultTurnTimeoutSeconds
    ) {
        this.alienService = alienService;
        this.historyService = historyService;
        this.defaultTurnTimeoutSeconds = defaultTurnTimeoutSeconds;
    }

    public record RoomCredentials(String roomCode, String matchId, String playerId, String playerToken) {}

    public RoomCredentials createRoom(String displayName, Integer turnTimeoutSeconds) {
        return createRoom(displayName, turnTimeoutSeconds, null, 8);
    }

    public RoomCredentials createRoom(String displayName, Integer turnTimeoutSeconds, String profileId) {
        return createRoom(displayName, turnTimeoutSeconds, profileId, 8);
    }

    public RoomCredentials createRoom(String displayName, Integer turnTimeoutSeconds, String profileId, Integer maxPlayers) {
        String name = sanitizeName(displayName, "Player 1");
        String code = generateRoomCode();
        String matchId = UUID.randomUUID().toString();
        String p1Id = UUID.randomUUID().toString();
        String p1Token = generateToken();
        int timeout = (turnTimeoutSeconds != null && turnTimeoutSeconds >= 10 && turnTimeoutSeconds <= 120)
            ? turnTimeoutSeconds : defaultTurnTimeoutSeconds;
        int maxP = (maxPlayers != null) ? Math.max(2, Math.min(8, maxPlayers)) : 8;

        Room.PlayerSlot owner = new Room.PlayerSlot(p1Id, p1Token, name);
        owner.profileId = profileId;
        Room room = new Room(code, matchId, timeout, owner, maxP);
        rooms.put(code, room);
        return new RoomCredentials(code, matchId, p1Id, p1Token);
    }

    public RoomCredentials joinRoom(String roomCode, String displayName) {
        return joinRoom(roomCode, displayName, null);
    }

    public RoomCredentials joinRoom(String roomCode, String displayName, String profileId) {
        Room room = getRoomOrThrow(roomCode);
        synchronized (room) {
            if (room.state == MatchState.CANCELLED) {
                throw new ApiException(HttpStatus.GONE, "ROOM_CANCELLED", "Room is no longer active.");
            }
            if (room.state != MatchState.WAITING_FOR_PLAYERS && room.state != MatchState.READY_CHECK) {
                throw new ApiException(HttpStatus.CONFLICT, "MATCH_IN_PROGRESS", "Match has already started.");
            }
            if (room.players.size() >= room.maxPlayers) {
                throw new ApiException(HttpStatus.CONFLICT, "ROOM_FULL", "Room already has " + room.maxPlayers + " players.");
            }
            int seat = room.players.size() + 1;
            String name = sanitizeName(displayName, "Player " + seat);
            String pId = UUID.randomUUID().toString();
            String pToken = generateToken();
            var p = new Room.PlayerSlot(pId, pToken, name);
            p.profileId = profileId;
            room.players.add(p);
            if (seat == 2) room.player2 = p;
            if (room.players.size() >= 2) room.state = MatchState.READY_CHECK;
            return new RoomCredentials(room.roomCode, room.matchId, pId, pToken);
        }
    }

    public Room getRoomOrThrow(String roomCode) {
        if (roomCode == null || roomCode.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ROOM_CODE", "Room code is required.");
        }
        Room room = rooms.get(roomCode.trim().toUpperCase(Locale.ROOT));
        if (room == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "ROOM_NOT_FOUND", "Room not found: " + roomCode);
        }
        return room;
    }

    public Room.PlayerSlot authenticate(Room room, String playerToken) {
        Room.PlayerSlot slot = room.findByToken(playerToken);
        if (slot == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_TOKEN", "Invalid or missing player token.");
        }
        return slot;
    }

    public Room setReady(String roomCode, String playerToken, boolean ready) {
        Room room = getRoomOrThrow(roomCode);
        synchronized (room) {
            Room.PlayerSlot slot = authenticate(room, playerToken);
            if (room.state != MatchState.READY_CHECK && room.state != MatchState.WAITING_FOR_PLAYERS) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_STATE", "Cannot change ready status in state " + room.state);
            }
            slot.ready = ready;
            return room;
        }
    }

    public Room startMatch(String roomCode, String playerToken) {
        Room room = getRoomOrThrow(roomCode);
        synchronized (room) {
            Room.PlayerSlot slot = authenticate(room, playerToken);
            if (!Objects.equals(slot.playerId, room.player1.playerId)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "NOT_ROOM_OWNER", "Only the room owner can start the match.");
            }
            if (room.players.size() < 2) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "NEED_TWO_PLAYERS", "Waiting for at least 2 players to join.");
            }
            if (room.players.stream().anyMatch(p -> !p.ready)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "PLAYERS_NOT_READY", "All joined players must be ready.");
            }
            if (room.state != MatchState.READY_CHECK) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_STATE", "Match cannot start from state " + room.state);
            }

            int poolSize = room.players.size() * 6;
            List<AlienDto> pool = DraftPoolGenerator.generatePool(
                alienService.getActiveAliens(),
                Map.of(),
                poolSize,
                random
            );
            List<String> ids = room.players.stream().map(p -> p.playerId).toList();
            room.draftEngine = new DraftEngine(ids, pool);
            room.battleOutcome = null;
            room.rematchVotes.clear();
            room.state = MatchState.DRAFTING;
            room.turnDeadline = Instant.now().plusSeconds(room.turnTimeoutSeconds);
            return room;
        }
    }

    public DraftEngine.DraftPickRecord selectAndPlace(String roomCode, String playerToken, String alienId, Category category) {
        Room room = getRoomOrThrow(roomCode);
        synchronized (room) {
            Room.PlayerSlot slot = authenticate(room, playerToken);
            if (room.state != MatchState.DRAFTING || room.draftEngine == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "NOT_DRAFTING", "Match is not in DRAFTING state.");
            }
            DraftEngine.DraftPickRecord record = room.draftEngine.pickAndPlace(slot.playerId, alienId, category, false);
            if (room.draftEngine.isDraftComplete()) {
                room.turnDeadline = null;
            } else {
                room.turnDeadline = Instant.now().plusSeconds(room.turnTimeoutSeconds);
            }
            return record;
        }
    }

    public boolean lockLineup(String roomCode, String playerToken) {
        Room room = getRoomOrThrow(roomCode);
        synchronized (room) {
            Room.PlayerSlot slot = authenticate(room, playerToken);
            if (room.state != MatchState.DRAFTING || room.draftEngine == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "NOT_DRAFTING", "Match is not in DRAFTING state.");
            }
            boolean bothLocked = room.draftEngine.lockLineup(slot.playerId);
            if (bothLocked) {
                room.state = MatchState.LINEUP_LOCKED;
                resolveBattle(room);
            }
            return bothLocked;
        }
    }

    private void resolveBattle(Room room) {
        Map<String, AlienDto> alienMap = alienService.getActiveAlienMap();
        List<String> ids = room.players.stream().map(p -> p.playerId).toList();
        Map<String, String> names = new LinkedHashMap<>();
        Map<String, Map<Category, String>> placements = new LinkedHashMap<>();
        for (Room.PlayerSlot p : room.players) {
            names.put(p.playerId, p.displayName);
            placements.put(p.playerId, room.draftEngine.getPlacementsForReveal(p.playerId));
        }
        BattleCalculator.BattleOutcome outcome = BattleCalculator.calculateMulti(ids, names, placements, alienMap);
        room.battleOutcome = outcome;
        room.state = MatchState.COMPLETED;
        historyService.recordMatch(room, outcome);
    }

    public boolean requestRematch(String roomCode, String playerToken) {
        Room room = getRoomOrThrow(roomCode);
        synchronized (room) {
            Room.PlayerSlot slot = authenticate(room, playerToken);
            if (room.state != MatchState.COMPLETED) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "MATCH_NOT_COMPLETED", "Rematch is only available after match completion.");
            }
            room.rematchVotes.put(slot.playerId, true);
            if (room.players.size() >= 2 && room.players.stream().allMatch(p -> Boolean.TRUE.equals(room.rematchVotes.get(p.playerId)))) {
                room.state = MatchState.READY_CHECK;
                for (Room.PlayerSlot p : room.players) {
                    p.ready = false;
                }
                room.draftEngine = null;
                room.battleOutcome = null;
                room.rematchVotes.clear();
                return true;
            }
            return false;
        }
    }

    public List<Room> checkTurnTimeouts() {
        Instant now = Instant.now();
        List<Room> timedOut = new ArrayList<>();
        for (Room room : rooms.values()) {
            synchronized (room) {
                if (room.state == MatchState.DRAFTING
                    && room.draftEngine != null
                    && !room.draftEngine.isDraftComplete()
                    && room.turnDeadline != null
                    && now.isAfter(room.turnDeadline)) {
                    room.draftEngine.autoPickOnTimeout();
                    room.turnDeadline = room.draftEngine.isDraftComplete()
                        ? null
                        : now.plusSeconds(room.turnTimeoutSeconds);
                    timedOut.add(room);
                }
            }
        }
        return timedOut;
    }

    public Map<String, Object> buildPublicView(Room room, String viewerPlayerId) {
        synchronized (room) {
            Map<String, Object> view = new LinkedHashMap<>();
            view.put("roomCode", room.roomCode);
            view.put("matchId", room.matchId);
            view.put("state", room.state.name());
            view.put("turnTimeoutSeconds", room.turnTimeoutSeconds);
            view.put("youPlayerId", viewerPlayerId);
            view.put("isOwner", room.player1 != null && room.player1.playerId.equals(viewerPlayerId));
            view.put("maxPlayers", room.maxPlayers);

            List<Map<String, Object>> players = new ArrayList<>();
            for (Room.PlayerSlot s : room.players) {
                players.add(playerSummary(s));
            }
            view.put("players", players);

            if (room.draftEngine != null) {
                Map<String, Object> draft = new LinkedHashMap<>();
                draft.put("pool", room.draftEngine.getPool());
                draft.put("currentTurnPlayerId", room.draftEngine.getCurrentTurnPlayerId());
                draft.put("turnNumber", room.draftEngine.getTurnNumber());
                draft.put("draftComplete", room.draftEngine.isDraftComplete());
                draft.put("alienOwners", room.draftEngine.getAlienOwnerById());
                draft.put("myPlacements", room.draftEngine.getOwnPlacements(viewerPlayerId));
                draft.put("opponentFilledCount", room.draftEngine.getOpponentFilledCount(viewerPlayerId));
                draft.put("myLocked", room.draftEngine.isPlayerLocked(viewerPlayerId));
                draft.put("bothLocked", room.draftEngine.isBothLocked());
                draft.put("history", room.draftEngine.getHistory());
                draft.put("turnDeadlineEpochMs", room.turnDeadline != null ? room.turnDeadline.toEpochMilli() : null);
                if (room.isRevealable()) {
                    draft.put("opponentPlacements", room.getSafeOpponentPlacements(viewerPlayerId));
                }
                view.put("draft", draft);
            }

            if (room.battleOutcome != null && room.isRevealable()) {
                view.put("battleOutcome", room.battleOutcome);
            }

            view.put("rematchVotes", Map.copyOf(room.rematchVotes));
            return view;
        }
    }

    private Map<String, Object> playerSummary(Room.PlayerSlot s) {
        return Map.of(
            "playerId", s.playerId,
            "displayName", s.displayName,
            "ready", s.ready,
            "connected", s.connected
        );
    }

    private String sanitizeName(String raw, String fallback) {
        if (raw == null || raw.isBlank()) return fallback;
        String trimmed = raw.trim();
        return trimmed.length() > 24 ? trimmed.substring(0, 24) : trimmed;
    }

    private String generateRoomCode() {
        StringBuilder sb = new StringBuilder(8);
        for (int i = 0; i < 8; i++) {
            sb.append(CODE_CHARS.charAt(random.nextInt(CODE_CHARS.length())));
        }
        String code = sb.toString();
        return rooms.containsKey(code) ? generateRoomCode() : code;
    }

    private String generateToken() {
        byte[] bytes = new byte[24];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
