package com.ben10draft.ai;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "auction_matchup_verdicts")
public class AuctionMatchupVerdictEntity {
    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "match_id", nullable = false)
    private UUID matchId;

    @Column(nullable = false)
    private String slot;

    @Column(name = "alien_a_id", nullable = false)
    private String alienAId;

    @Column(name = "alien_b_id", nullable = false)
    private String alienBId;

    @Column(nullable = false)
    private String verdict;

    @Column(name = "winning_player_id")
    private String winningPlayerId;

    @Column(nullable = false)
    private String explanation;

    @Column(name = "abilities_considered", nullable = false)
    private String abilitiesConsidered;

    @Column(name = "counters_considered", nullable = false)
    private String countersConsidered;

    @Column(name = "canon_evidence", nullable = false)
    private String canonEvidence;

    @Column(name = "source_references", nullable = false)
    private String sourceReferences;

    @Column(nullable = false)
    private String confidence;

    @Column(name = "evidence_basis", nullable = false)
    private String evidenceBasis;

    @Column(name = "ai_provider", nullable = false)
    private String aiProvider;

    @Column(name = "ai_model", nullable = false)
    private String aiModel;

    @Column(name = "latency_ms", nullable = false)
    private long latencyMs;

    @Column(name = "reviewed_by_admin", nullable = false)
    private boolean reviewedByAdmin = false;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getMatchId() { return matchId; }
    public void setMatchId(UUID matchId) { this.matchId = matchId; }
    public String getSlot() { return slot; }
    public void setSlot(String slot) { this.slot = slot; }
    public String getAlienAId() { return alienAId; }
    public void setAlienAId(String alienAId) { this.alienAId = alienAId; }
    public String getAlienBId() { return alienBId; }
    public void setAlienBId(String alienBId) { this.alienBId = alienBId; }
    public String getVerdict() { return verdict; }
    public void setVerdict(String verdict) { this.verdict = verdict; }
    public String getWinningPlayerId() { return winningPlayerId; }
    public void setWinningPlayerId(String winningPlayerId) { this.winningPlayerId = winningPlayerId; }
    public String getExplanation() { return explanation; }
    public void setExplanation(String explanation) { this.explanation = explanation; }
    public String getAbilitiesConsidered() { return abilitiesConsidered; }
    public void setAbilitiesConsidered(String abilitiesConsidered) { this.abilitiesConsidered = abilitiesConsidered; }
    public String getCountersConsidered() { return countersConsidered; }
    public void setCountersConsidered(String countersConsidered) { this.countersConsidered = countersConsidered; }
    public String getCanonEvidence() { return canonEvidence; }
    public void setCanonEvidence(String canonEvidence) { this.canonEvidence = canonEvidence; }
    public String getSourceReferences() { return sourceReferences; }
    public void setSourceReferences(String sourceReferences) { this.sourceReferences = sourceReferences; }
    public String getConfidence() { return confidence; }
    public void setConfidence(String confidence) { this.confidence = confidence; }
    public String getEvidenceBasis() { return evidenceBasis; }
    public void setEvidenceBasis(String evidenceBasis) { this.evidenceBasis = evidenceBasis; }
    public String getAiProvider() { return aiProvider; }
    public void setAiProvider(String aiProvider) { this.aiProvider = aiProvider; }
    public String getAiModel() { return aiModel; }
    public void setAiModel(String aiModel) { this.aiModel = aiModel; }
    public long getLatencyMs() { return latencyMs; }
    public void setLatencyMs(long latencyMs) { this.latencyMs = latencyMs; }
    public boolean isReviewedByAdmin() { return reviewedByAdmin; }
    public void setReviewedByAdmin(boolean reviewedByAdmin) { this.reviewedByAdmin = reviewedByAdmin; }
    public Instant getCreatedAt() { return createdAt; }
}
