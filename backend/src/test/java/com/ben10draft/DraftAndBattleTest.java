package com.ben10draft;

import com.ben10draft.alien.AlienDto;
import com.ben10draft.battle.BattleCalculator;
import com.ben10draft.common.ApiException;
import com.ben10draft.common.Category;
import com.ben10draft.common.Rarity;
import com.ben10draft.draft.DraftEngine;
import com.ben10draft.draft.DraftPoolGenerator;
import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

class DraftAndBattleTest {

    private List<AlienDto> sampleCatalogue() {
        List<AlienDto> list = new ArrayList<>();
        Rarity[] rarities = {
            Rarity.MYTHIC, Rarity.LEGENDARY, Rarity.LEGENDARY, Rarity.EPIC,
            Rarity.EPIC, Rarity.RARE, Rarity.RARE, Rarity.RARE,
            Rarity.UNCOMMON, Rarity.UNCOMMON, Rarity.COMMON, Rarity.COMMON,
            Rarity.COMMON, Rarity.RARE, Rarity.EPIC
        };
        for (int i = 0; i < 15; i++) {
            int base = (i == 0) ? 95 : 40 + (i * 3);
            Map<Category, Integer> stats = Map.of(
                Category.IQ, i == 10 ? 99 : base,
                Category.STRENGTH, base,
                Category.SPEED, base,
                Category.DURABILITY, base,
                Category.BATTLE_IQ, base,
                Category.SPECIAL_ABILITY, base
            );
            list.add(new AlienDto(
                "alien-" + i, "Alien " + i, "Classic", "classic", rarities[i],
                "Desc", "Special", "Strong", "Weak",
                stats, "assets/aliens/a.svg", "assets/aliens/a.svg", "PLACEHOLDER", true, true
            ));
        }
        return list;
    }

    @Test
    void poolGeneratorProduces12UniqueAliens() {
        List<AlienDto> cat = sampleCatalogue();
        List<AlienDto> pool = DraftPoolGenerator.generatePool(cat, new Random(42));
        assertEquals(12, pool.size());
        assertEquals(12, pool.stream().map(AlienDto::id).distinct().count());
    }

    @Test
    void draftEnforcesTurnsDuplicatesAndHiddenPlacements() {
        List<AlienDto> pool = DraftPoolGenerator.generatePool(sampleCatalogue(), new Random(1));
        DraftEngine engine = new DraftEngine("p1", "p2", pool);

        assertThrows(ApiException.class, () ->
            engine.pickAndPlace("p2", pool.get(0).id(), Category.IQ, false)
        );

        engine.pickAndPlace("p1", pool.get(0).id(), Category.IQ, false);
        assertEquals("p2", engine.getCurrentTurnPlayerId());

        // Duplicate alien rejected
        assertThrows(ApiException.class, () ->
            engine.pickAndPlace("p2", pool.get(0).id(), Category.IQ, false)
        );

        engine.pickAndPlace("p2", pool.get(1).id(), Category.IQ, false);
        // Duplicate category for p1 rejected
        assertThrows(ApiException.class, () ->
            engine.pickAndPlace("p1", pool.get(2).id(), Category.IQ, false)
        );

        // Hidden placements cannot be revealed early
        assertThrows(ApiException.class, () -> engine.getPlacementsForReveal("p2"));
    }

    @Test
    void fullDraftLockAndBattleScoring() {
        List<AlienDto> cat = sampleCatalogue();
        List<AlienDto> pool = cat.subList(0, 12);
        DraftEngine engine = new DraftEngine("p1", "p2", pool);
        Category[] cats = Category.values();

        for (int i = 0; i < 6; i++) {
            engine.pickAndPlace("p1", pool.get(i * 2).id(), cats[i], false);
            engine.pickAndPlace("p2", pool.get(i * 2 + 1).id(), cats[i], false);
        }

        assertTrue(engine.isDraftComplete());
        assertFalse(engine.lockLineup("p1"));
        assertTrue(engine.lockLineup("p2"));

        Map<String, AlienDto> map = new HashMap<>();
        cat.forEach(a -> map.put(a.id(), a));
        var outcome = BattleCalculator.calculate(
            "p1", "p2",
            engine.getPlacementsForReveal("p1"),
            engine.getPlacementsForReveal("p2"),
            map
        );
        assertEquals(6, outcome.categories().size());
        assertEquals(6.0, outcome.player1TotalPoints() + outcome.player2TotalPoints(), 0.001);
    }
}
