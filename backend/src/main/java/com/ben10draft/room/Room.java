package com.ben10draft.room;

import com.ben10draft.battle.BattleCalculator;
import com.ben10draft.common.Category;
import com.ben10draft.common.MatchState;
import com.ben10draft.draft.DraftEngine;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

public class Room {
    public static class PlayerSlot {
        public final String playerId;
        public final String playerToken;
        public volatile String profileId;
        public volatile String displayName;
        public volatile boolean ready;
        public volatile boolean connected;

        public PlayerSlot(String playerId, String playerToken, String displayName) {
            this.playerId = playerId;
            this.playerToken = playerToken;
            this.displayName = displayName;
            this.ready = false;
            this.connected = true;
        }
    }

    public final String roomCode;
    public final String matchId;
    public final int turnTimeoutSeconds;
    public final Instant createdAt = Instant.now();
    public volatile Instant expiresAt;

    public volatile MatchState state = MatchState.WAITING_FOR_PLAYERS;
    public volatile PlayerSlot player1;
    public volatile PlayerSlot player2;
    public volatile DraftEngine draftEngine;
    public volatile BattleCalculator.BattleOutcome battleOutcome;
    public volatile Instant turnDeadline;
    public final Map<String, Boolean> rematchVotes = new ConcurrentHashMap<>();

    public Room(String roomCode, String matchId, int turnTimeoutSeconds, PlayerSlot owner) {
        this.roomCode = roomCode;
        this.matchId = matchId;
        this.turnTimeoutSeconds = turnTimeoutSeconds;
        this.player1 = owner;
        this.expiresAt = Instant.now().plusSeconds(3600);
    }

    public PlayerSlot findByToken(String token) {
        if (token == null) return null;
        if (player1 != null && token.equals(player1.playerToken)) return player1;
        if (player2 != null && token.equals(player2.playerToken)) return player2;
        return null;
    }

    public boolean isRevealable() {
        return state == MatchState.BATTLE_REVEAL || state == MatchState.COMPLETED;
    }

    public Map<Category, String> getSafeOpponentPlacements(String viewerPlayerId) {
        if (draftEngine == null || !isRevealable()) {
            return Map.of();
        }
        String oppId = (player1 != null && viewerPlayerId.equals(player1.playerId))
            ? (player2 != null ? player2.playerId : null)
            : (player1 != null ? player1.playerId : null);
        return oppId == null ? Map.of() : draftEngine.getPlacementsForReveal(oppId);
    }
}
