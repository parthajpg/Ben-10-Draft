package com.ben10draft.auction;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "auction_config")
public class AuctionConfigEntity {
    @Id
    private String id = "default";

    @Column(nullable = false)
    private boolean enabled = true;

    @Column(name = "starting_budget", nullable = false)
    private int startingBudget = 1000;

    @Column(name = "starting_bid", nullable = false)
    private int startingBid = 50;

    @Column(name = "min_increment", nullable = false)
    private int minIncrement = 25;

    @Column(name = "auction_duration_seconds", nullable = false)
    private int auctionDurationSeconds = 15;

    @Column(name = "aliens_per_player", nullable = false)
    private int aliensPerPlayer = 5;

    @Column(name = "allow_duplicate_across_matches", nullable = false)
    private boolean allowDuplicateAcrossMatches = true;

    @Column(name = "ai_provider", nullable = false)
    private String aiProvider = "GEMINI";

    @Column(name = "ai_model", nullable = false)
    private String aiModel = "gemini-2.5-flash";

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public String getId() { return id; }
    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
    public int getStartingBudget() { return startingBudget; }
    public void setStartingBudget(int startingBudget) { this.startingBudget = startingBudget; }
    public int getStartingBid() { return startingBid; }
    public void setStartingBid(int startingBid) { this.startingBid = startingBid; }
    public int getMinIncrement() { return minIncrement; }
    public void setMinIncrement(int minIncrement) { this.minIncrement = minIncrement; }
    public int getAuctionDurationSeconds() { return auctionDurationSeconds; }
    public void setAuctionDurationSeconds(int auctionDurationSeconds) { this.auctionDurationSeconds = auctionDurationSeconds; }
    public int getAliensPerPlayer() { return aliensPerPlayer; }
    public void setAliensPerPlayer(int aliensPerPlayer) { this.aliensPerPlayer = aliensPerPlayer; }
    public boolean isAllowDuplicateAcrossMatches() { return allowDuplicateAcrossMatches; }
    public void setAllowDuplicateAcrossMatches(boolean v) { this.allowDuplicateAcrossMatches = v; }
    public String getAiProvider() { return aiProvider; }
    public void setAiProvider(String aiProvider) { this.aiProvider = aiProvider; }
    public String getAiModel() { return aiModel; }
    public void setAiModel(String aiModel) { this.aiModel = aiModel; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
