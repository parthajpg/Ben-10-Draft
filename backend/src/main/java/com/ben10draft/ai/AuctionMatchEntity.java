package com.ben10draft.ai;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "auction_matches")
public class AuctionMatchEntity {
    @Id
    private UUID id;

    @Column(name = "room_code", nullable = false)
    private String roomCode;

    @Column(nullable = false)
    private String state;

    @Column(name = "player1_id", nullable = false)
    private String player1Id;

    @Column(name = "player2_id")
    private String player2Id;

    @Column(name = "player1_wins", nullable = false)
    private int player1Wins;

    @Column(name = "player2_wins", nullable = false)
    private int player2Wins;

    @Column(nullable = false)
    private int draws;

    @Column(name = "needs_review_count", nullable = false)
    private int needsReviewCount;

    @Column(name = "winner_player_id")
    private String winnerPlayerId;

    @Column(name = "is_draw", nullable = false)
    private boolean draw;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "completed_at")
    private Instant completedAt;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getRoomCode() { return roomCode; }
    public void setRoomCode(String roomCode) { this.roomCode = roomCode; }
    public String getState() { return state; }
    public void setState(String state) { this.state = state; }
    public String getPlayer1Id() { return player1Id; }
    public void setPlayer1Id(String player1Id) { this.player1Id = player1Id; }
    public String getPlayer2Id() { return player2Id; }
    public void setPlayer2Id(String player2Id) { this.player2Id = player2Id; }
    public int getPlayer1Wins() { return player1Wins; }
    public void setPlayer1Wins(int player1Wins) { this.player1Wins = player1Wins; }
    public int getPlayer2Wins() { return player2Wins; }
    public void setPlayer2Wins(int player2Wins) { this.player2Wins = player2Wins; }
    public int getDraws() { return draws; }
    public void setDraws(int draws) { this.draws = draws; }
    public int getNeedsReviewCount() { return needsReviewCount; }
    public void setNeedsReviewCount(int needsReviewCount) { this.needsReviewCount = needsReviewCount; }
    public String getWinnerPlayerId() { return winnerPlayerId; }
    public void setWinnerPlayerId(String winnerPlayerId) { this.winnerPlayerId = winnerPlayerId; }
    public boolean isDraw() { return draw; }
    public void setDraw(boolean draw) { this.draw = draw; }
    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
}
