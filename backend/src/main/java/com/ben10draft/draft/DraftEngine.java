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

    private final List<String> playerIds;
    private final List<AlienDto> pool;
    private final Set<String> poolIds;
    private final Map<String, String> alienOwnerById = new HashMap<>();
    private final Map<String, Map<Category, String>> placementsByPlayer = new HashMap<>();
    private final Map<String, Boolean> lockedByPlayer = new HashMap<>();
    private final List<DraftPickRecord> history = new ArrayList<>();

    private String currentTurnPlayerId;
    private int turnNumber = 1;

    public DraftEngine(String player1Id, String player2Id, List<AlienDto> pool) {
        this(List.of(player1Id, player2Id), pool);
    }

    public DraftEngine(List<String> playerIds, List<AlienDto> pool) {
        this.playerIds = List.copyOf(playerIds);
        this.pool = List.copyOf(pool);
        this.poolIds = new HashSet<>();
        for (AlienDto a : pool) {
            this.poolIds.add(a.id());
        }
        for (String pid : this.playerIds) {
            this.placementsByPlayer.put(pid, new EnumMap<>(Category.class));
            this.lockedByPlayer.put(pid, false);
        }
        this.currentTurnPlayerId = this.playerIds.isEmpty() ? null : this.playerIds.get(0);
    }

    public synchronized DraftPickRecord pickAndPlace(String playerId, String alienId, Category category, boolean autoSelected) {
        if (isDraftComplete()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "DRAFT_COMPLETE", "All draft picks are already completed.");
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
            int curIdx = playerIds.indexOf(playerId);
            currentTurnPlayerId = playerIds.get((curIdx + 1) % playerIds.size());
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
            throw new ApiException(HttpStatus.BAD_REQUEST, "DRAFT_INCOMPLETE", "Cannot lock lineup before all picks are complete.");
        }
        if (!lockedByPlayer.containsKey(playerId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "UNKNOWN_PLAYER", "Player is not in this match.");
        }
        lockedByPlayer.put(playerId, true);
        return isBothLocked();
    }

    public synchronized boolean isDraftComplete() {
        return history.size() >= playerIds.size() * 6;
    }

    public synchronized boolean isBothLocked() {
        return !playerIds.isEmpty() && playerIds.stream().allMatch(id -> Boolean.TRUE.equals(lockedByPlayer.get(id)));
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
        int maxOther = 0;
        for (String pid : playerIds) {
            if (!pid.equals(viewerPlayerId)) {
                Map<Category, String> opp = placementsByPlayer.get(pid);
                if (opp != null && opp.size() > maxOther) {
                    maxOther = opp.size();
                }
            }
        }
        return maxOther;
    }

    public synchronized Map<Category, String> getPlacementsForReveal(String playerId) {
        if (!isBothLocked()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "LINEUPS_NOT_LOCKED", "Hidden placements cannot be revealed before all lineups lock.");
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
