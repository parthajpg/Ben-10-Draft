package com.ben10draft.draft;

import com.ben10draft.alien.AlienDto;
import com.ben10draft.common.ApiException;
import com.ben10draft.common.Category;
import org.springframework.http.HttpStatus;

import java.util.*;

public class DraftEngine {

    public record DraftPickRecord(
        int turnNumber,
        String playerId,
        String alienId,
        boolean autoSelected
    ) {}

    private final String player1Id;
    private final String player2Id;
    private final List<AlienDto> pool;
    private final Set<String> poolIds;
    private final Map<String, String> alienOwnerById = new HashMap<>();
    private final Map<String, Map<Category, String>> placementsByPlayer = new HashMap<>();
    private final Map<String, Boolean> lockedByPlayer = new HashMap<>();
    private final List<DraftPickRecord> history = new ArrayList<>();

    private String currentTurnPlayerId;
    private int turnNumber = 1;

    public DraftEngine(String player1Id, String player2Id, List<AlienDto> pool) {
        this.player1Id = player1Id;
        this.player2Id = player2Id;
        this.pool = List.copyOf(pool);
        this.poolIds = new HashSet<>();
        for (AlienDto a : pool) {
            this.poolIds.add(a.id());
        }
        this.placementsByPlayer.put(player1Id, new EnumMap<>(Category.class));
        this.placementsByPlayer.put(player2Id, new EnumMap<>(Category.class));
        this.lockedByPlayer.put(player1Id, false);
        this.lockedByPlayer.put(player2Id, false);
        this.currentTurnPlayerId = player1Id;
    }

    public synchronized DraftPickRecord pickAndPlace(String playerId, String alienId, Category category, boolean autoSelected) {
        if (isDraftComplete()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "DRAFT_COMPLETE", "All 12 draft picks are already completed.");
        }
        if (!Objects.equals(currentTurnPlayerId, playerId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NOT_YOUR_TURN", "It is not your turn to draft.");
        }
        if (!poolIds.contains(alienId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ALIEN", "Alien is not in this match's draft pool.");
        }
        if (alienOwnerById.containsKey(alienId)) {
            throw new ApiException(HttpStatus.CONFLICT, "ALIEN_ALREADY_DRAFTED", "Alien has already been drafted.");
        }
        Map<Category, String> playerSlots = placementsByPlayer.get(playerId);
        if (playerSlots == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "UNKNOWN_PLAYER", "Player is not part of this draft.");
        }
        if (playerSlots.containsKey(category)) {
            throw new ApiException(HttpStatus.CONFLICT, "CATEGORY_FILLED", "Category already has a confirmed placement: " + category);
        }

        alienOwnerById.put(alienId, playerId);
        playerSlots.put(category, alienId);
        DraftPickRecord record = new DraftPickRecord(turnNumber, playerId, alienId, autoSelected);
        history.add(record);

        turnNumber++;
        if (!isDraftComplete()) {
            currentTurnPlayerId = Objects.equals(playerId, player1Id) ? player2Id : player1Id;
        } else {
            currentTurnPlayerId = null;
        }
        return record;
    }

    public synchronized DraftPickRecord autoPickOnTimeout() {
        if (isDraftComplete() || currentTurnPlayerId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "DRAFT_COMPLETE", "Draft is already complete.");
        }
        String alienId = pool.stream()
            .map(AlienDto::id)
            .filter(id -> !alienOwnerById.containsKey(id))
            .findFirst()
            .orElseThrow();
        Map<Category, String> slots = placementsByPlayer.get(currentTurnPlayerId);
        Category category = Arrays.stream(Category.values())
            .filter(c -> !slots.containsKey(c))
            .findFirst()
            .orElseThrow();
        return pickAndPlace(currentTurnPlayerId, alienId, category, true);
    }

    public synchronized boolean lockLineup(String playerId) {
        if (!isDraftComplete()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "DRAFT_INCOMPLETE", "Cannot lock lineup before all 12 picks are complete.");
        }
        if (!lockedByPlayer.containsKey(playerId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "UNKNOWN_PLAYER", "Player is not in this match.");
        }
        lockedByPlayer.put(playerId, true);
        return isBothLocked();
    }

    public synchronized boolean isDraftComplete() {
        return history.size() >= 12;
    }

    public synchronized boolean isBothLocked() {
        return Boolean.TRUE.equals(lockedByPlayer.get(player1Id))
            && Boolean.TRUE.equals(lockedByPlayer.get(player2Id));
    }

    public synchronized String getCurrentTurnPlayerId() {
        return currentTurnPlayerId;
    }

    public synchronized int getTurnNumber() {
        return turnNumber;
    }

    public List<AlienDto> getPool() {
        return pool;
    }

    public synchronized Map<String, String> getAlienOwnerById() {
        return Map.copyOf(alienOwnerById);
    }

    public synchronized Map<Category, String> getOwnPlacements(String playerId) {
        Map<Category, String> own = placementsByPlayer.get(playerId);
        return own == null ? Map.of() : Collections.unmodifiableMap(new EnumMap<>(own));
    }

    public synchronized int getOpponentFilledCount(String viewerPlayerId) {
        String opponentId = Objects.equals(viewerPlayerId, player1Id) ? player2Id : player1Id;
        Map<Category, String> opp = placementsByPlayer.get(opponentId);
        return opp == null ? 0 : opp.size();
    }

    public synchronized Map<Category, String> getPlacementsForReveal(String playerId) {
        if (!isBothLocked()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "LINEUPS_NOT_LOCKED", "Hidden placements cannot be revealed before both lineups lock.");
        }
        return getOwnPlacements(playerId);
    }

    public synchronized boolean isPlayerLocked(String playerId) {
        return Boolean.TRUE.equals(lockedByPlayer.get(playerId));
    }

    public synchronized List<DraftPickRecord> getHistory() {
        return List.copyOf(history);
    }
}
