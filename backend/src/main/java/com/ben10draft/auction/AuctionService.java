package com.ben10draft.auction;

import com.ben10draft.ai.*;
import com.ben10draft.alien.AlienDto;
import com.ben10draft.alien.AlienService;
import com.ben10draft.common.ApiException;
import com.ben10draft.history.HistoryService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AuctionService {

    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private final SecureRandom random = new SecureRandom();
    private final Map<String, AuctionRoom> rooms = new ConcurrentHashMap<>();

    private final AuctionConfigRepository configRepository;
    private final AlienService alienService;
    private final AiBattleJudgeService judgeService;
    private final AuctionMatchRepository matchRepository;
    private final AuctionMatchupVerdictRepository verdictRepository;
    private final HistoryService historyService;

    public AuctionService(
        AuctionConfigRepository configRepository,
        AlienService alienService,
        AiBattleJudgeService judgeService,
        AuctionMatchRepository matchRepository,
        AuctionMatchupVerdictRepository verdictRepository,
        HistoryService historyService
    ) {
        this.configRepository = configRepository;
        this.alienService = alienService;
        this.judgeService = judgeService;
        this.matchRepository = matchRepository;
        this.verdictRepository = verdictRepository;
        this.historyService = historyService;
    }

    public record RoomCredentials(String roomCode, String matchId, String playerId, String playerToken) {}

    public AuctionConfigEntity getActiveConfig() {
        return configRepository.findById("default").orElseGet(AuctionConfigEntity::new);
    }

    public RoomCredentials createRoom(String displayName) {
        return createRoom(displayName, 8, null);
    }

    public RoomCredentials createRoom(String displayName, int maxPlayers) {
        return createRoom(displayName, maxPlayers, null);
    }

    public RoomCredentials createRoom(String displayName, int maxPlayers, String profileId) {
        AuctionConfigEntity cfg = getActiveConfig();
        if (!cfg.isEnabled()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "AUCTION_DISABLED", "Auction Mode is currently disabled by admin.");
        }
        String code = generateCode();
        UUID matchId = UUID.randomUUID();
        String p1Id = UUID.randomUUID().toString();
        String p1Token = generateToken();
        var owner = new AuctionRoom.PlayerSlot(p1Id, p1Token, sanitize(displayName, "Player 1"), cfg.getStartingBudget());
        owner.profileId = profileId;
        AuctionRoom room = new AuctionRoom(code, matchId, cfg, owner, maxPlayers);
        rooms.put(code, room);
        return new RoomCredentials(code, matchId.toString(), p1Id, p1Token);
    }

    public RoomCredentials joinRoom(String roomCode, String displayName) {
        return joinRoom(roomCode, displayName, null);
    }

    public RoomCredentials joinRoom(String roomCode, String displayName, String profileId) {
        AuctionRoom room = getRoomOrThrow(roomCode);
        synchronized (room) {
            if (room.state == AuctionState.CANCELLED) {
                throw new ApiException(HttpStatus.GONE, "ROOM_CANCELLED", "Auction room is cancelled.");
            }
            if (room.state != AuctionState.WAITING_FOR_PLAYERS && room.state != AuctionState.AUCTION_READY) {
                throw new ApiException(HttpStatus.CONFLICT, "MATCH_IN_PROGRESS", "Auction has already started.");
            }
            if (room.players.size() >= room.maxPlayers) {
                throw new ApiException(HttpStatus.CONFLICT, "ROOM_FULL", "Auction room already has " + room.maxPlayers + " players.");
            }
            int seat = room.players.size() + 1;
            String pId = UUID.randomUUID().toString();
            String pToken = generateToken();
            var joined = new AuctionRoom.PlayerSlot(pId, pToken, sanitize(displayName, "Player " + seat), room.config.getStartingBudget());
            joined.profileId = profileId;
            room.players.add(joined);
            if (room.players.size() >= 2) {
                room.state = AuctionState.AUCTION_READY;
            }
            return new RoomCredentials(room.roomCode, room.matchId.toString(), pId, pToken);
        }
    }

    public AuctionRoom getRoomOrThrow(String code) {
        if (code == null || code.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CODE", "Room code required.");
        }
        AuctionRoom room = rooms.get(code.trim().toUpperCase(Locale.ROOT));
        if (room == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "ROOM_NOT_FOUND", "Auction room not found: " + code);
        }
        return room;
    }

    public AuctionRoom.PlayerSlot authenticate(AuctionRoom room, String token) {
        AuctionRoom.PlayerSlot slot = room.findByToken(token);
        if (slot == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_TOKEN", "Invalid player token.");
        }
        return slot;
    }

    public AuctionRoom setReady(String roomCode, String token, boolean ready) {
        AuctionRoom room = getRoomOrThrow(roomCode);
        synchronized (room) {
            var slot = authenticate(room, token);
            if (room.state != AuctionState.AUCTION_READY && room.state != AuctionState.WAITING_FOR_PLAYERS) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_STATE", "Cannot ready in state " + room.state);
            }
            slot.ready = ready;
            return room;
        }
    }

    public AuctionRoom startAuction(String roomCode, String token) {
        AuctionRoom room = getRoomOrThrow(roomCode);
        synchronized (room) {
            var slot = authenticate(room, token);
            AuctionRoom.PlayerSlot owner = room.getOwner();
            if (owner == null || !slot.playerId.equals(owner.playerId)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "NOT_OWNER", "Only room owner can start.");
            }
            if (room.players.size() < 2 || room.players.stream().anyMatch(p -> !p.ready)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "NOT_READY", "At least 2 players must join and all players must be ready.");
            }
            if (room.state != AuctionState.AUCTION_READY) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_STATE", "Cannot start from " + room.state);
            }

            List<AlienDto> all = new ArrayList<>(alienService.getActiveAliens());
            int requiredPool = room.config.getAliensPerPlayer() * room.players.size();
            if (all.size() < requiredPool) {
                throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "INSUFFICIENT_ALIENS", "Not enough active aliens for " + room.players.size() + " players.");
            }
            Collections.shuffle(all, random);
            room.pool.clear();
            int poolSize = Math.min(all.size(), Math.max(15, requiredPool + 6));
            room.pool.addAll(all.subList(0, poolSize));
            room.currentIndex = 0;
            room.highestBid = 0;
            room.highestBidderId = null;
            room.currentBidHistory.clear();
            room.lastRoundStatus = "AUCTION STARTED (" + room.players.size() + " PLAYERS)";
            room.state = AuctionState.AUCTION_ACTIVE;
            room.roundDeadline = Instant.now().plusSeconds(room.config.getAuctionDurationSeconds());
            return room;
        }
    }

    public record BidOutcome(AuctionRoom room, String outbidPlayerId) {}

    public BidOutcome placeBid(String roomCode, String token, int amount) {
        AuctionRoom room = getRoomOrThrow(roomCode);
        synchronized (room) {
            var bidder = authenticate(room, token);
            if (room.state != AuctionState.AUCTION_ACTIVE) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "AUCTION_NOT_ACTIVE", "Auction is not active.");
            }
            AlienDto alien = room.currentAlien();
            if (alien == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "NO_ACTIVE_ALIEN", "No alien currently up for auction.");
            }
            int targetCount = room.config.getAliensPerPlayer();
            if (bidder.acquired.size() >= targetCount) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "ROSTER_FULL", "You already acquired " + targetCount + " aliens.");
            }
            if (bidder.playerId.equals(room.highestBidderId)) {
                throw new ApiException(HttpStatus.CONFLICT, "ALREADY_LEADING", "You already hold the highest bid.");
            }

            int minRequired = (room.highestBid == 0)
                ? room.config.getStartingBid()
                : room.highestBid + room.config.getMinIncrement();
            if (amount < minRequired) {
                throw new ApiException(HttpStatus.CONFLICT, "BID_TOO_LOW", "Minimum valid bid is " + minRequired);
            }
            if (amount > bidder.budget) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INSUFFICIENT_BUDGET", "Bid exceeds your remaining budget (" + bidder.budget + ").");
            }

            String prevLeader = room.highestBidderId;
            room.highestBid = amount;
            room.highestBidderId = bidder.playerId;
            bidder.passedCurrentRound = false;
            room.currentBidHistory.add(new AuctionRoom.BidRecord(bidder.playerId, bidder.displayName, amount));
            room.lastRoundStatus = bidder.displayName + " bid " + amount;

            Instant minDeadline = Instant.now().plusSeconds(4);
            if (room.roundDeadline != null && room.roundDeadline.isBefore(minDeadline)) {
                room.roundDeadline = minDeadline;
            }
            return new BidOutcome(room, prevLeader);
        }
    }

    public AuctionRoom passRound(String roomCode, String token) {
        AuctionRoom room = getRoomOrThrow(roomCode);
        synchronized (room) {
            var slot = authenticate(room, token);
            if (room.state != AuctionState.AUCTION_ACTIVE) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "AUCTION_NOT_ACTIVE", "Auction is not active.");
            }
            slot.passedCurrentRound = true;
            int targetCount = room.config.getAliensPerPlayer();
            boolean anyChallengerLeft = room.players.stream().anyMatch(p ->
                p.acquired.size() < targetCount
                && !p.playerId.equals(room.highestBidderId)
                && !p.passedCurrentRound
            );
            if (!anyChallengerLeft) {
                closeCurrentRound(room);
            }
            return room;
        }
    }

    public List<AuctionRoom> checkExpiredRounds() {
        Instant now = Instant.now();
        List<AuctionRoom> updated = new ArrayList<>();
        for (AuctionRoom room : rooms.values()) {
            synchronized (room) {
                if (room.state == AuctionState.AUCTION_ACTIVE
                    && room.roundDeadline != null
                    && !now.isBefore(room.roundDeadline)) {
                    closeCurrentRound(room);
                    updated.add(room);
                }
            }
        }
        return updated;
    }

    public void closeCurrentRound(AuctionRoom room) {
        AlienDto alien = room.currentAlien();
        int targetCount = room.config.getAliensPerPlayer();
        if (alien != null) {
            if (room.highestBidderId != null) {
                AuctionRoom.PlayerSlot winner = room.findById(room.highestBidderId);
                if (winner != null) {
                    winner.budget = Math.max(0, winner.budget - room.highestBid);
                    winner.acquired.add(alien);
                    room.lastRoundStatus = "SOLD: " + alien.name() + " to " + winner.displayName + " for " + room.highestBid;
                }
            } else {
                int needed = room.players.stream().mapToInt(p -> Math.max(0, targetCount - p.acquired.size())).sum();
                int remainingPool = room.pool.size() - room.currentIndex;
                if (remainingPool <= needed) {
                    AuctionRoom.PlayerSlot receiver = room.players.stream()
                        .filter(p -> p.acquired.size() < targetCount)
                        .min(Comparator.comparingInt(p -> p.acquired.size()))
                        .orElse(null);
                    if (receiver != null) {
                        receiver.acquired.add(alien);
                        room.lastRoundStatus = "FALLBACK ASSIGNED: " + alien.name() + " to " + receiver.displayName;
                    }
                } else {
                    room.lastRoundStatus = "UNSOLD: " + alien.name();
                }
            }
        }

        room.currentIndex++;
        room.highestBid = 0;
        room.highestBidderId = null;
        room.currentBidHistory.clear();
        for (AuctionRoom.PlayerSlot p : room.players) {
            p.passedCurrentRound = false;
        }

        boolean allFull = room.players.stream().allMatch(p -> p.acquired.size() >= targetCount);
        if (allFull) {
            room.state = AuctionState.LINEUP_PLACEMENT;
            room.roundDeadline = null;
            return;
        }

        if (room.currentIndex >= room.pool.size()) {
            // Top up any incomplete player from remaining active aliens so no player is stuck
            Set<String> usedIds = new HashSet<>();
            for (AuctionRoom.PlayerSlot p : room.players) {
                for (AlienDto a : p.acquired) usedIds.add(a.id());
            }
            for (AlienDto candidate : alienService.getActiveAliens()) {
                if (usedIds.contains(candidate.id())) continue;
                AuctionRoom.PlayerSlot needy = room.players.stream()
                    .filter(p -> p.acquired.size() < targetCount)
                    .min(Comparator.comparingInt(p -> p.acquired.size()))
                    .orElse(null);
                if (needy == null) break;
                needy.acquired.add(candidate);
                usedIds.add(candidate.id());
            }
            room.state = AuctionState.LINEUP_PLACEMENT;
            room.roundDeadline = null;
            return;
        }

        room.roundDeadline = Instant.now().plusSeconds(room.config.getAuctionDurationSeconds());
    }

    public AuctionRoom placeAlien(String roomCode, String token, AuctionSlot slotKey, String alienId) {
        AuctionRoom room = getRoomOrThrow(roomCode);
        synchronized (room) {
            var player = authenticate(room, token);
            if (room.state != AuctionState.LINEUP_PLACEMENT) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "NOT_PLACEMENT_PHASE", "Lineup placement is not active.");
            }
            if (player.lineupLocked) {
                throw new ApiException(HttpStatus.CONFLICT, "LINEUP_LOCKED", "Your lineup is already locked.");
            }
            boolean ownsAlien = player.acquired.stream().anyMatch(a -> a.id().equals(alienId));
            if (!ownsAlien) {
                throw new ApiException(HttpStatus.FORBIDDEN, "ALIEN_NOT_OWNED", "You do not own alien: " + alienId);
            }

            AuctionSlot previousSlot = null;
            for (Map.Entry<AuctionSlot, String> e : player.placements.entrySet()) {
                if (e.getValue().equals(alienId)) {
                    previousSlot = e.getKey();
                    break;
                }
            }
            String displaced = player.placements.get(slotKey);
            player.placements.put(slotKey, alienId);
            if (previousSlot != null && previousSlot != slotKey) {
                if (displaced != null) {
                    player.placements.put(previousSlot, displaced);
                } else {
                    player.placements.remove(previousSlot);
                }
            }
            return room;
        }
    }

    public boolean lockLineup(String roomCode, String token) {
        AuctionRoom room = getRoomOrThrow(roomCode);
        synchronized (room) {
            var player = authenticate(room, token);
            if (room.state != AuctionState.LINEUP_PLACEMENT) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "NOT_PLACEMENT_PHASE", "Lineup placement is not active.");
            }
            int required = room.config.getAliensPerPlayer();
            if (player.placements.size() < required || player.placements.values().stream().distinct().count() < required) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INCOMPLETE_LINEUP", "All " + required + " slots must contain distinct aliens.");
            }
            player.lineupLocked = true;

            if (room.players.size() >= 2 && room.players.stream().allMatch(p -> p.lineupLocked)) {
                room.state = AuctionState.BATTLE_JUDGING;
                return true;
            }
            return false;
        }
    }

    public AuctionRoom evaluateAllMatchups(String roomCode) {
        AuctionRoom room = getRoomOrThrow(roomCode);
        Map<String, AlienDto> alienMap = alienService.getActiveAlienMap();
        List<AuctionRoom.PlayerSlot> snapshotPlayers;
        synchronized (room) {
            snapshotPlayers = new ArrayList<>(room.players);
        }

        List<MatchupVerdictDto> results = new ArrayList<>();
        List<AuctionRoom.MatchupPlayers> participants = new ArrayList<>();
        Map<String, Integer> slotWins = new LinkedHashMap<>();
        for (AuctionRoom.PlayerSlot p : snapshotPlayers) {
            slotWins.put(p.playerId, 0);
        }

        int p1W = 0, p2W = 0, drw = 0, rev = 0;

        for (AuctionSlot slot : AuctionSlot.values()) {
            AuctionRoom.PlayerSlot champ = snapshotPlayers.get(0);
            String slotWinnerId = null;

            for (int i = 1; i < snapshotPlayers.size(); i++) {
                AuctionRoom.PlayerSlot challenger = snapshotPlayers.get(i);
                AlienDto alienA = alienMap.get(champ.placements.get(slot));
                AlienDto alienB = alienMap.get(challenger.placements.get(slot));

                MatchupVerdictDto v = judgeService.judgeMatchup(
                    slot.name(), champ.playerId, challenger.playerId, alienA, alienB, room.config
                );
                results.add(v);
                participants.add(new AuctionRoom.MatchupPlayers(
                    champ.playerId, champ.displayName, challenger.playerId, challenger.displayName
                ));

                if ("PLAYER_1_WIN".equals(v.verdict())) {
                    slotWinnerId = champ.playerId;
                    if (snapshotPlayers.size() == 2) p1W++;
                } else if ("PLAYER_2_WIN".equals(v.verdict())) {
                    champ = challenger;
                    slotWinnerId = challenger.playerId;
                    if (snapshotPlayers.size() == 2) p2W++;
                } else if ("DRAW".equals(v.verdict())) {
                    drw++;
                } else {
                    rev++;
                }
            }

            if (slotWinnerId != null) {
                slotWins.merge(slotWinnerId, 1, Integer::sum);
            }
        }

        synchronized (room) {
            room.verdicts.clear();
            room.verdicts.addAll(results);
            room.matchupPlayers.clear();
            room.matchupPlayers.addAll(participants);
            room.playerWins.clear();
            room.playerWins.putAll(slotWins);

            if (snapshotPlayers.size() == 2) {
                room.player1Wins = p1W;
                room.player2Wins = p2W;
            } else {
                room.player1Wins = slotWins.getOrDefault(snapshotPlayers.get(0).playerId, 0);
                room.player2Wins = snapshotPlayers.size() > 1 ? slotWins.getOrDefault(snapshotPlayers.get(1).playerId, 0) : 0;
            }
            room.draws = drw;
            room.needsReviewCount = rev;

            int topWins = slotWins.values().stream().mapToInt(Integer::intValue).max().orElse(0);
            List<String> topPlayers = slotWins.entrySet().stream()
                .filter(e -> e.getValue() == topWins && topWins > 0)
                .map(Map.Entry::getKey)
                .toList();
            if (topPlayers.size() == 1) {
                room.winnerPlayerId = topPlayers.get(0);
                room.isDraw = false;
            } else {
                room.winnerPlayerId = null;
                room.isDraw = true;
            }

            room.state = AuctionState.MATCH_COMPLETED;
            try {
                persistResults(room);
            } catch (Exception ex) {
                org.slf4j.LoggerFactory.getLogger(AuctionService.class)
                    .error("Failed to persist auction results for room {}", room.roomCode, ex);
            }
            try {
                historyService.recordAuctionMatch(room);
            } catch (Exception ex) {
                org.slf4j.LoggerFactory.getLogger(AuctionService.class)
                    .error("Failed to record auction match history for room {}", room.roomCode, ex);
            }
            return room;
        }
    }

    private void persistResults(AuctionRoom room) {
        AuctionRoom.PlayerSlot p1 = room.players.get(0);
        AuctionRoom.PlayerSlot p2 = room.players.size() > 1 ? room.players.get(1) : null;
        AuctionMatchEntity match = new AuctionMatchEntity();
        match.setId(room.matchId);
        match.setRoomCode(room.roomCode);
        match.setState(room.state.name());
        match.setPlayer1Id(p1.playerId);
        match.setPlayer2Id(p2 != null ? p2.playerId : null);
        match.setPlayer1Wins(room.player1Wins);
        match.setPlayer2Wins(room.player2Wins);
        match.setDraws(room.draws);
        match.setNeedsReviewCount(room.needsReviewCount);
        match.setWinnerPlayerId(room.winnerPlayerId);
        match.setDraw(room.isDraw);
        match.setCompletedAt(Instant.now());
        matchRepository.save(match);

        for (MatchupVerdictDto v : room.verdicts) {
            AuctionMatchupVerdictEntity e = new AuctionMatchupVerdictEntity();
            e.setMatchId(room.matchId);
            e.setSlot(v.slot());
            e.setAlienAId(v.alienAId());
            e.setAlienBId(v.alienBId());
            e.setVerdict(v.verdict());
            e.setWinningPlayerId(v.winningPlayerId());
            e.setExplanation(v.explanation());
            e.setAbilitiesConsidered(v.abilitiesConsidered());
            e.setCountersConsidered(v.countersConsidered());
            e.setCanonEvidence(v.canonEvidence());
            e.setSourceReferences(v.sourceReferences());
            e.setConfidence(v.confidence());
            e.setEvidenceBasis(v.evidenceBasis());
            e.setAiProvider(v.aiProvider());
            e.setAiModel(v.aiModel());
            e.setLatencyMs(v.latencyMs());
            verdictRepository.save(e);
        }
    }

    public Map<String, Object> buildPublicView(AuctionRoom room, String viewerPlayerId) {
        synchronized (room) {
            AuctionRoom.PlayerSlot owner = room.getOwner();
            Map<String, Object> view = new LinkedHashMap<>();
            view.put("roomCode", room.roomCode);
            view.put("matchId", room.matchId.toString());
            view.put("state", room.state.name());
            view.put("youPlayerId", viewerPlayerId);
            view.put("isOwner", owner != null && owner.playerId.equals(viewerPlayerId));
            view.put("maxPlayers", room.maxPlayers);
            view.put("config", Map.of(
                "startingBudget", room.config.getStartingBudget(),
                "startingBid", room.config.getStartingBid(),
                "minIncrement", room.config.getMinIncrement(),
                "auctionDurationSeconds", room.config.getAuctionDurationSeconds(),
                "aliensPerPlayer", room.config.getAliensPerPlayer()
            ));

            List<Map<String, Object>> players = new ArrayList<>();
            for (AuctionRoom.PlayerSlot s : room.players) {
                players.add(playerSummary(s, room.playerWins.getOrDefault(s.playerId, 0)));
            }
            view.put("players", players);

            Map<String, Object> auction = new LinkedHashMap<>();
            auction.put("currentAlien", room.currentAlien());
            auction.put("currentIndex", room.currentIndex);
            auction.put("poolSize", room.pool.size());
            auction.put("highestBid", room.highestBid);
            auction.put("highestBidderId", room.highestBidderId);
            auction.put("roundDeadlineEpochMs", room.roundDeadline != null ? room.roundDeadline.toEpochMilli() : null);
            auction.put("bidHistory", List.copyOf(room.currentBidHistory));
            auction.put("lastRoundStatus", room.lastRoundStatus);
            view.put("auction", auction);

            AuctionRoom.PlayerSlot me = room.findById(viewerPlayerId);
            if (me != null) {
                view.put("myAcquired", List.copyOf(me.acquired));
                view.put("myPlacements", new EnumMap<>(me.placements));
                view.put("myLocked", me.lineupLocked);
            }
            boolean allOthersLocked = room.players.stream()
                .filter(p -> !p.playerId.equals(viewerPlayerId))
                .allMatch(p -> p.lineupLocked);
            view.put("opponentLocked", allOthersLocked);
            view.put("opponentAcquired", List.of());

            if (room.isRevealable() && !room.verdicts.isEmpty()) {
                Map<String, Object> resultsMap = new LinkedHashMap<>();
                resultsMap.put("verdicts", List.copyOf(room.verdicts));
                resultsMap.put("matchupPlayers", List.copyOf(room.matchupPlayers));
                resultsMap.put("playerWins", new LinkedHashMap<>(room.playerWins));
                resultsMap.put("player1Wins", room.player1Wins);
                resultsMap.put("player2Wins", room.player2Wins);
                resultsMap.put("draws", room.draws);
                resultsMap.put("needsReviewCount", room.needsReviewCount);
                resultsMap.put("winnerPlayerId", room.winnerPlayerId != null ? room.winnerPlayerId : "");
                resultsMap.put("draw", room.isDraw);
                view.put("results", resultsMap);
            }
            return view;
        }
    }

    private Map<String, Object> playerSummary(AuctionRoom.PlayerSlot s, int slotWins) {
        return Map.of(
            "playerId", s.playerId,
            "displayName", s.displayName,
            "ready", s.ready,
            "connected", s.connected,
            "budget", s.budget,
            "acquiredCount", s.acquired.size(),
            "lineupLocked", s.lineupLocked,
            "slotWins", slotWins
        );
    }

    private String sanitize(String raw, String fallback) {
        if (raw == null || raw.isBlank()) return fallback;
        String t = raw.trim();
        return t.length() > 24 ? t.substring(0, 24) : t;
    }

    private String generateCode() {
        StringBuilder sb = new StringBuilder(8);
        for (int i = 0; i < 8; i++) sb.append(CODE_CHARS.charAt(random.nextInt(CODE_CHARS.length())));
        String code = sb.toString();
        return rooms.containsKey(code) ? generateCode() : code;
    }

    private String generateToken() {
        byte[] bytes = new byte[24];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
