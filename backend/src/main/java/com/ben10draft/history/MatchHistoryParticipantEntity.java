package com.ben10draft.history;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "match_history_participants")
public class MatchHistoryParticipantEntity {
    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "history_id", nullable = false)
    private UUID historyId;

    @Column(name = "profile_id", nullable = false)
    private String profileId;

    @Column(nullable = false)
    private boolean won;

    public UUID getId() { return id; }
    public UUID getHistoryId() { return historyId; }
    public void setHistoryId(UUID historyId) { this.historyId = historyId; }
    public String getProfileId() { return profileId; }
    public void setProfileId(String profileId) { this.profileId = profileId; }
    public boolean isWon() { return won; }
    public void setWon(boolean won) { this.won = won; }
}
