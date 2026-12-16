package com.ben10draft.battle;

import com.ben10draft.alien.AlienDto;
import com.ben10draft.common.Category;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public final class BattleCalculator {

    public record CategoryOutcome(
        Category category,
        String p1AlienId,
        String p1AlienName,
        int p1Score,
        String p2AlienId,
        String p2AlienName,
        int p2Score,
        double p1Points,
        double p2Points,
        String winnerPlayerId,
        boolean tie
    ) {}

    public record BattleOutcome(
        List<CategoryOutcome> categories,
        double player1TotalPoints,
        double player2TotalPoints,
        String winnerPlayerId,
        boolean draw
    ) {}

    private BattleCalculator() {}

    public static BattleOutcome calculate(
        String player1Id,
        String player2Id,
        Map<Category, String> p1Placements,
        Map<Category, String> p2Placements,
        Map<String, AlienDto> alienById
    ) {
        List<CategoryOutcome> outcomes = new ArrayList<>();
        double p1Total = 0.0;
        double p2Total = 0.0;

        for (Category category : Category.values()) {
            String p1AlienId = p1Placements.get(category);
            String p2AlienId = p2Placements.get(category);
            AlienDto a1 = alienById.get(p1AlienId);
            AlienDto a2 = alienById.get(p2AlienId);

            int s1 = a1.stats().getOrDefault(category, 0);
            int s2 = a2.stats().getOrDefault(category, 0);

            double p1Pts;
            double p2Pts;
            String winnerId = null;
            boolean tie = false;

            if (s1 > s2) {
                p1Pts = 1.0;
                p2Pts = 0.0;
                winnerId = player1Id;
            } else if (s2 > s1) {
                p1Pts = 0.0;
                p2Pts = 1.0;
                winnerId = player2Id;
            } else {
                p1Pts = 0.5;
                p2Pts = 0.5;
                tie = true;
            }

            p1Total += p1Pts;
            p2Total += p2Pts;

            outcomes.add(new CategoryOutcome(
                category,
                p1AlienId, a1.name(), s1,
                p2AlienId, a2.name(), s2,
                p1Pts, p2Pts,
                winnerId, tie
            ));
        }

        boolean draw = Double.compare(p1Total, p2Total) == 0;
        String overallWinner = draw ? null : (p1Total > p2Total ? player1Id : player2Id);

        return new BattleOutcome(outcomes, p1Total, p2Total, overallWinner, draw);
    }
}
