package com.ben10draft.alien;

import com.ben10draft.common.Category;
import jakarta.persistence.*;

@Entity
@Table(name = "alien_stats")
public class AlienStatsEntity {
    @Id
    @Column(name = "alien_id")
    private String alienId;

    @OneToOne
    @MapsId
    @JoinColumn(name = "alien_id")
    private AlienEntity alien;

    private int iq;
    private int strength;
    private int speed;
    private int durability;

    @Column(name = "battle_iq")
    private int battleIq;

    @Column(name = "special_ability_score")
    private int specialAbilityScore;

    public int getScore(Category category) {
        return switch (category) {
            case IQ -> iq;
            case STRENGTH -> strength;
            case SPEED -> speed;
            case DURABILITY -> durability;
            case BATTLE_IQ -> battleIq;
            case SPECIAL_ABILITY -> specialAbilityScore;
        };
    }

    public void setAlien(AlienEntity alien) { this.alien = alien; }
    public int getIq() { return iq; }
    public void setIq(int iq) { this.iq = iq; }
    public int getStrength() { return strength; }
    public void setStrength(int strength) { this.strength = strength; }
    public int getSpeed() { return speed; }
    public void setSpeed(int speed) { this.speed = speed; }
    public int getDurability() { return durability; }
    public void setDurability(int durability) { this.durability = durability; }
    public int getBattleIq() { return battleIq; }
    public void setBattleIq(int battleIq) { this.battleIq = battleIq; }
    public int getSpecialAbilityScore() { return specialAbilityScore; }
    public void setSpecialAbilityScore(int specialAbilityScore) { this.specialAbilityScore = specialAbilityScore; }
}
