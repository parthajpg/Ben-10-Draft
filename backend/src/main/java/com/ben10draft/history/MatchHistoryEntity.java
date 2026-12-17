package com.ben10draft.history;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "match_history_entries")
public class MatchHistoryEntity {
    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "match_id", nullable = false)
    private String matchId;

    @Column(nullable = false)
    private String mode;

    @Column(name = "room_code", nullable = false)
    private String roomCode;

    @Column(name = "player1_name", nullable = false)
    private String player1Name;

    @Column(name = "player2_name", nullable = false)
    private String player2Name;

    @Column(name = "player1_points", nullable = false)
    private double player1Points;

    @Column(name = "player2_points", nullable = false)
    private double player2Points;

    @Column(name = "players_summary", nullable = false)
    private String playersSummary;

    @Column(name = "winner_name")
    private String winnerName;

    @Column(name = "is_draw", nullable = false)
    private boolean isDraw;

    @Column(name = "completed_at", nullable = false)
    private Instant completedAt = Instant.now();

    public UUID getId() { return id; }
    public String getMatchId() { return matchId; }
    public void setMatchId(String matchId) { this.matchId = matchId; }
    public String getMode() { return mode; }
    public void setMode(String mode) { this.mode = mode; }
    public String getRoomCode() { return roomCode; }
    public void setRoomCode(String roomCode) { this.roomCode = roomCode; }
    public String getPlayer1Name() { return player1Name; }
    public void setPlayer1Name(String player1Name) { this.player1Name = player1Name; }
    public String getPlayer2Name() { return player2Name; }
    public void setPlayer2Name(String player2Name) { this.player2Name = player2Name; }
    public double getPlayer1Points() { return player1Points; }
    public void setPlayer1Points(double player1Points) { this.player1Points = player1Points; }
    public double getPlayer2Points() { return player2Points; }
    public void setPlayer2Points(double player2Points) { this.player2Points = player2Points; }
    public String getPlayersSummary() { return playersSummary; }
    public void setPlayersSummary(String playersSummary) { this.playersSummary = playersSummary; }
    public String getWinnerName() { return winnerName; }
    public void setWinnerName(String winnerName) { this.winnerName = winnerName; }
    public boolean isDraw() { return isDraw; }
    public void setDraw(boolean draw) { isDraw = draw; }
    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
}
