package com.ben10draft.alien;

import com.ben10draft.common.Category;
import com.ben10draft.common.Rarity;
import java.util.Map;

public record AlienDto(
    String id,
    String name,
    String series,
    String universeId,
    Rarity rarity,
    String description,
    String specialAbility,
    String strengths,
    String weaknesses,
    Map<Category, Integer> stats,
    String portraitPath,
    String battleArtPath,
    String assetStatus,
    boolean active,
    boolean published
) {
    public static AlienDto from(AlienEntity e) {
        AlienStatsEntity s = e.getStats();
        Map<Category, Integer> statsMap = Map.of(
            Category.IQ, s != null ? s.getIq() : 0,
            Category.STRENGTH, s != null ? s.getStrength() : 0,
            Category.SPEED, s != null ? s.getSpeed() : 0,
            Category.DURABILITY, s != null ? s.getDurability() : 0,
            Category.BATTLE_IQ, s != null ? s.getBattleIq() : 0,
            Category.SPECIAL_ABILITY, s != null ? s.getSpecialAbilityScore() : 0
        );
        AlienAssetEntity a = e.getAsset();
        return new AlienDto(
            e.getId(),
            e.getName(),
            e.getSeries(),
            e.getUniverseId(),
            e.getRarity(),
            e.getDescription(),
            e.getSpecialAbility(),
            e.getStrengths(),
            e.getWeaknesses(),
            statsMap,
            a != null ? a.getPortraitPath() : "assets/aliens/" + e.getId() + ".svg",
            a != null ? a.getBattleArtPath() : "assets/aliens/" + e.getId() + ".svg",
            a != null ? a.getDownloadStatus() : "PLACEHOLDER",
            e.isActive(),
            e.isPublished()
        );
    }
}
