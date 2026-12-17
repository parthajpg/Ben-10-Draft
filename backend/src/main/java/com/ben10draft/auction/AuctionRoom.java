package com.ben10draft.auction;

import com.ben10draft.ai.MatchupVerdictDto;
import com.ben10draft.alien.AlienDto;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

public class AuctionRoom {
    public static class BidRecord {
        public final String playerId;
        public final String displayName;
        public final int amount;
        public final long timestamp;

        public BidRecord(String playerId, String displayName, int amount) {
            this.playerId = playerId;
            this.displayName = displayName;
            this.amount = amount;
            this.timestamp = System.currentTimeMillis();
        }
    }

    public static class PlayerSlot {
        public final String playerId;
        public final String playerToken;
        public volatile String profileId;
        public volatile String displayName;
        public volatile boolean ready;
        public volatile boolean connected;
        public volatile int budget;
        public final List<AlienDto> acquired = new ArrayList<>();
        public final Map<AuctionSlot, String> placements = new EnumMap<>(AuctionSlot.class);
        public volatile boolean lineupLocked = false;
        public volatile boolean passedCurrentRound = false;

        public PlayerSlot(String playerId, String playerToken, String displayName, int budget) {
            this.playerId = playerId;
            this.playerToken = playerToken;
            this.displayName = displayName;
            this.budget = budget;
            this.connected = true;
        }
    }

    public record MatchupPlayers(String playerAId, String playerAName, String playerBId, String playerBName) {}

    public final String roomCode;
    public final UUID matchId;
    public final AuctionConfigEntity config;
    public final int maxPlayers;
    public final Instant createdAt = Instant.now();

    public volatile AuctionState state = AuctionState.WAITING_FOR_PLAYERS;
    public final List<PlayerSlot> players = new ArrayList<>();

    public final List<AlienDto> pool = new ArrayList<>();
    public volatile int currentIndex = 0;
    public volatile int highestBid = 0;
    public volatile String highestBidderId = null;
    public volatile Instant roundDeadline = null;
    public final List<BidRecord> currentBidHistory = new ArrayList<>();
    public volatile String lastRoundStatus = "";

    public final List<MatchupVerdictDto> verdicts = new ArrayList<>();
    public final List<MatchupPlayers> matchupPlayers = new ArrayList<>();
    public final Map<String, Integer> playerWins = new LinkedHashMap<>();
    public volatile int player1Wins = 0;
    public volatile int player2Wins = 0;
    public volatile int draws = 0;
    public volatile int needsReviewCount = 0;
    public volatile String winnerPlayerId = null;
    public volatile boolean isDraw = false;
    public final Map<String, Boolean> rematchVotes = new ConcurrentHashMap<>();

    public AuctionRoom(String roomCode, UUID matchId, AuctionConfigEntity config, PlayerSlot owner, int maxPlayers) {
        this.roomCode = roomCode;
        this.matchId = matchId;
        this.config = config;
        this.maxPlayers = Math.max(2, Math.min(8, maxPlayers));
        this.players.add(owner);
    }

    public PlayerSlot getOwner() {
        return players.isEmpty() ? null : players.get(0);
    }

    public PlayerSlot findByToken(String token) {
        if (token == null) return null;
        for (PlayerSlot p : players) {
            if (token.equals(p.playerToken)) return p;
        }
        return null;
    }

    public PlayerSlot findById(String playerId) {
        if (playerId == null) return null;
        for (PlayerSlot p : players) {
            if (playerId.equals(p.playerId)) return p;
        }
        return null;
    }

    public AlienDto currentAlien() {
        return (currentIndex >= 0 && currentIndex < pool.size()) ? pool.get(currentIndex) : null;
    }

    public boolean isRevealable() {
        return state == AuctionState.LINEUPS_LOCKED
            || state == AuctionState.BATTLE_JUDGING
            || state == AuctionState.RESULTS_READY
            || state == AuctionState.MATCH_COMPLETED;
    }
}
