package com.ben10draft.draft;

import com.ben10draft.alien.AlienDto;
import com.ben10draft.common.Rarity;

import java.util.*;

public final class DraftPoolGenerator {

    private static final Map<Rarity, Integer> DEFAULT_DISTRIBUTION = Map.of(
        Rarity.MYTHIC, 1,
        Rarity.LEGENDARY, 2,
        Rarity.EPIC, 2,
        Rarity.RARE, 3,
        Rarity.UNCOMMON, 2,
        Rarity.COMMON, 2
    );

    private DraftPoolGenerator() {}

    public static List<AlienDto> generatePool(List<AlienDto> catalogue, Random rng) {
        return generatePool(catalogue, DEFAULT_DISTRIBUTION, 12, rng);
    }

    public static List<AlienDto> generatePool(
        List<AlienDto> catalogue,
        Map<Rarity, Integer> distribution,
        int targetSize,
        Random rng
    ) {
        Map<Rarity, List<AlienDto>> byRarity = new EnumMap<>(Rarity.class);
        for (Rarity r : Rarity.values()) {
            byRarity.put(r, new ArrayList<>());
        }
        for (AlienDto alien : catalogue) {
            byRarity.get(alien.rarity()).add(alien);
        }
        for (List<AlienDto> list : byRarity.values()) {
            Collections.shuffle(list, rng);
        }

        List<AlienDto> selected = new ArrayList<>();
        Set<String> usedIds = new HashSet<>();

        for (Map.Entry<Rarity, Integer> entry : distribution.entrySet()) {
            List<AlienDto> candidates = byRarity.get(entry.getKey());
            int count = Math.min(entry.getValue(), candidates.size());
            for (int i = 0; i < count && selected.size() < targetSize; i++) {
                AlienDto a = candidates.get(i);
                if (usedIds.add(a.id())) {
                    selected.add(a);
                }
            }
        }

        if (selected.size() < targetSize) {
            List<AlienDto> remaining = new ArrayList<>(catalogue);
            Collections.shuffle(remaining, rng);
            for (AlienDto a : remaining) {
                if (selected.size() >= targetSize) break;
                if (usedIds.add(a.id())) {
                    selected.add(a);
                }
            }
        }

        Collections.shuffle(selected, rng);
        return selected;
    }
}
