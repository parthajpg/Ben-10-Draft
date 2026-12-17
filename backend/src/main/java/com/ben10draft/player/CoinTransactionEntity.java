package com.ben10draft.player;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "coin_transactions")
public class CoinTransactionEntity {
    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "player_id", nullable = false)
    private String playerId;

    @Column(nullable = false)
    private long amount;

    @Column(nullable = false)
    private String reason;

    @Column(nullable = false)
    private String mode;

    @Column(name = "match_id")
    private String matchId;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public String getPlayerId() { return playerId; }
    public void setPlayerId(String playerId) { this.playerId = playerId; }
    public long getAmount() { return amount; }
    public void setAmount(long amount) { this.amount = amount; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
    public String getMode() { return mode; }
    public void setMode(String mode) { this.mode = mode; }
    public String getMatchId() { return matchId; }
    public void setMatchId(String matchId) { this.matchId = matchId; }
    public Instant getCreatedAt() { return createdAt; }
}
