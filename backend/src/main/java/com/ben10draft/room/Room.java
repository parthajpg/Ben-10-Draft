package com.ben10draft.room;

import com.ben10draft.battle.BattleCalculator;
import com.ben10draft.common.Category;
import com.ben10draft.common.MatchState;
import com.ben10draft.draft.DraftEngine;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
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
    public final int maxPlayers;
    public final Instant createdAt = Instant.now();
    public volatile Instant expiresAt;

    public volatile MatchState state = MatchState.WAITING_FOR_PLAYERS;
    public final List<PlayerSlot> players = new ArrayList<>();
    public volatile PlayerSlot player1;
    public volatile PlayerSlot player2;
    public volatile DraftEngine draftEngine;
    public volatile BattleCalculator.BattleOutcome battleOutcome;
    public volatile Instant turnDeadline;
    public final Map<String, Boolean> rematchVotes = new ConcurrentHashMap<>();

    public Room(String roomCode, String matchId, int turnTimeoutSeconds, PlayerSlot owner) {
        this(roomCode, matchId, turnTimeoutSeconds, owner, 8);
    }

    public Room(String roomCode, String matchId, int turnTimeoutSeconds, PlayerSlot owner, int maxPlayers) {
        this.roomCode = roomCode;
        this.matchId = matchId;
        this.turnTimeoutSeconds = turnTimeoutSeconds;
        this.maxPlayers = Math.max(2, Math.min(8, maxPlayers));
        this.players.add(owner);
        this.player1 = owner;
        this.expiresAt = Instant.now().plusSeconds(3600);
    }

    public PlayerSlot findByToken(String token) {
        if (token == null) return null;
        for (PlayerSlot p : players) {
            if (token.equals(p.playerToken)) return p;
        }
        return null;
    }

    public boolean isRevealable() {
        return state == MatchState.BATTLE_REVEAL || state == MatchState.COMPLETED;
    }

    public Map<Category, String> getSafeOpponentPlacements(String viewerPlayerId) {
        if (draftEngine == null || !isRevealable()) {
            return Map.of();
        }
        for (PlayerSlot p : players) {
            if (!p.playerId.equals(viewerPlayerId)) {
                return draftEngine.getPlacementsForReveal(p.playerId);
            }
        }
        return Map.of();
    }
}
