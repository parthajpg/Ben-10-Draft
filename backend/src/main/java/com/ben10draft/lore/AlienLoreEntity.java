package com.ben10draft.lore;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "alien_lore")
public class AlienLoreEntity {
    @Id
    @Column(name = "alien_id")
    private String alienId;

    @Column(nullable = false)
    private String continuity;

    @Column(name = "canonical_abilities", nullable = false)
    private String canonicalAbilities;

    @Column(name = "demonstrated_feats", nullable = false)
    private String demonstratedFeats;

    @Column(nullable = false)
    private String weaknesses;

    @Column(nullable = false)
    private String limitations;

    @Column(name = "notable_fights", nullable = false)
    private String notableFights;

    @Column(nullable = false)
    private String transformations;

    @Column(name = "source_references", nullable = false)
    private String sourceReferences;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public String getAlienId() { return alienId; }
    public void setAlienId(String alienId) { this.alienId = alienId; }
    public String getContinuity() { return continuity; }
    public void setContinuity(String continuity) { this.continuity = continuity; }
    public String getCanonicalAbilities() { return canonicalAbilities; }
    public void setCanonicalAbilities(String canonicalAbilities) { this.canonicalAbilities = canonicalAbilities; }
    public String getDemonstratedFeats() { return demonstratedFeats; }
    public void setDemonstratedFeats(String demonstratedFeats) { this.demonstratedFeats = demonstratedFeats; }
    public String getWeaknesses() { return weaknesses; }
    public void setWeaknesses(String weaknesses) { this.weaknesses = weaknesses; }
    public String getLimitations() { return limitations; }
    public void setLimitations(String limitations) { this.limitations = limitations; }
    public String getNotableFights() { return notableFights; }
    public void setNotableFights(String notableFights) { this.notableFights = notableFights; }
    public String getTransformations() { return transformations; }
    public void setTransformations(String transformations) { this.transformations = transformations; }
    public String getSourceReferences() { return sourceReferences; }
    public void setSourceReferences(String sourceReferences) { this.sourceReferences = sourceReferences; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
