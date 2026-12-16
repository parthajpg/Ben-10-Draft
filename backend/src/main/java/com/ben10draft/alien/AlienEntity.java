package com.ben10draft.alien;

import com.ben10draft.common.Rarity;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "aliens")
public class AlienEntity {
    @Id
    private String id;

    @Column(nullable = false, unique = true)
    private String name;

    @Column(nullable = false)
    private String series;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Rarity rarity;

    @Column(nullable = false)
    private String description;

    @Column(name = "special_ability", nullable = false)
    private String specialAbility;

    @Column(nullable = false)
    private String strengths;

    @Column(nullable = false)
    private String weaknesses;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "universe_id")
    private String universeId = "classic";

    @Column(nullable = false)
    private boolean published = true;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @OneToOne(mappedBy = "alien", cascade = CascadeType.ALL, fetch = FetchType.EAGER)
    private AlienStatsEntity stats;

    @OneToOne(mappedBy = "alien", cascade = CascadeType.ALL, fetch = FetchType.EAGER)
    private AlienAssetEntity asset;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getSeries() { return series; }
    public void setSeries(String series) { this.series = series; }
    public Rarity getRarity() { return rarity; }
    public void setRarity(Rarity rarity) { this.rarity = rarity; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getSpecialAbility() { return specialAbility; }
    public void setSpecialAbility(String specialAbility) { this.specialAbility = specialAbility; }
    public String getStrengths() { return strengths; }
    public void setStrengths(String strengths) { this.strengths = strengths; }
    public String getWeaknesses() { return weaknesses; }
    public void setWeaknesses(String weaknesses) { this.weaknesses = weaknesses; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public String getUniverseId() { return universeId; }
    public void setUniverseId(String universeId) { this.universeId = universeId; }
    public boolean isPublished() { return published; }
    public void setPublished(boolean published) { this.published = published; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
    public AlienStatsEntity getStats() { return stats; }
    public void setStats(AlienStatsEntity stats) { this.stats = stats; }
    public AlienAssetEntity getAsset() { return asset; }
    public void setAsset(AlienAssetEntity asset) { this.asset = asset; }
}
