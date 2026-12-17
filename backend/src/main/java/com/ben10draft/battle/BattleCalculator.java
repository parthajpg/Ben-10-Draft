package com.ben10draft.battle;

import com.ben10draft.alien.AlienDto;
import com.ben10draft.common.Category;

import java.util.*;

public final class BattleCalculator {

    public record ParticipantScore(
        String playerId,
        String displayName,
        String alienId,
        String alienName,
        int score,
        double points
    ) {}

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
        boolean tie,
        List<ParticipantScore> participantScores
    ) {}

    public record BattleOutcome(
        List<CategoryOutcome> categories,
        double player1TotalPoints,
        double player2TotalPoints,
        Map<String, Double> playerPoints,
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
        return calculateMulti(
            List.of(player1Id, player2Id),
            Map.of(player1Id, "Player 1", player2Id, "Player 2"),
            Map.of(player1Id, p1Placements, player2Id, p2Placements),
            alienById
        );
    }

    public static BattleOutcome calculateMulti(
        List<String> playerIds,
        Map<String, String> displayNames,
        Map<String, Map<Category, String>> placementsByPlayer,
        Map<String, AlienDto> alienById
    ) {
        List<CategoryOutcome> outcomes = new ArrayList<>();
        Map<String, Double> totals = new LinkedHashMap<>();
        for (String pid : playerIds) {
            totals.put(pid, 0.0);
        }

        for (Category category : Category.values()) {
            int maxScore = Integer.MIN_VALUE;
            Map<String, Integer> scores = new LinkedHashMap<>();
            Map<String, AlienDto> aliens = new LinkedHashMap<>();

            for (String pid : playerIds) {
                String alienId = placementsByPlayer.getOrDefault(pid, Map.of()).get(category);
                AlienDto alien = alienById.get(alienId);
                int sc = alien != null ? alien.stats().getOrDefault(category, 0) : 0;
                scores.put(pid, sc);
                aliens.put(pid, alien);
                if (sc > maxScore) maxScore = sc;
            }

            final int topScore = maxScore;
            List<String> topPlayers = scores.entrySet().stream()
                .filter(e -> e.getValue() == topScore)
                .map(Map.Entry::getKey)
                .toList();

            boolean tie = topPlayers.size() > 1;
            String winnerId = tie ? null : topPlayers.get(0);
            double share = tie ? (topPlayers.size() == 2 ? 0.5 : Math.round((1.0 / topPlayers.size()) * 100.0) / 100.0) : 1.0;

            List<ParticipantScore> pScores = new ArrayList<>();
            for (String pid : playerIds) {
                double pts = topPlayers.contains(pid) ? share : 0.0;
                totals.merge(pid, pts, Double::sum);
                AlienDto a = aliens.get(pid);
                pScores.add(new ParticipantScore(
                    pid,
                    displayNames.getOrDefault(pid, "Hero"),
                    a != null ? a.id() : "",
                    a != null ? a.name() : "?",
                    scores.getOrDefault(pid, 0),
                    pts
                ));
            }

            String p1Id = playerIds.get(0);
            String p2Id = playerIds.size() > 1 ? playerIds.get(1) : p1Id;
            AlienDto a1 = aliens.get(p1Id);
            AlienDto a2 = aliens.get(p2Id);

            outcomes.add(new CategoryOutcome(
                category,
                a1 != null ? a1.id() : "",
                a1 != null ? a1.name() : "?",
                scores.getOrDefault(p1Id, 0),
                a2 != null ? a2.id() : "",
                a2 != null ? a2.name() : "?",
                scores.getOrDefault(p2Id, 0),
                pScores.get(0).points(),
                pScores.size() > 1 ? pScores.get(1).points() : 0.0,
                winnerId,
                tie,
                pScores
            ));
        }

        double maxTotal = totals.values().stream().mapToDouble(Double::doubleValue).max().orElse(0.0);
        List<String> overallTop = totals.entrySet().stream()
            .filter(e -> Math.abs(e.getValue() - maxTotal) < 0.0001)
            .map(Map.Entry::getKey)
            .toList();

        boolean draw = overallTop.size() != 1;
        String winnerPlayerId = draw ? null : overallTop.get(0);

        double p1Total = totals.getOrDefault(playerIds.get(0), 0.0);
        double p2Total = playerIds.size() > 1 ? totals.getOrDefault(playerIds.get(1), 0.0) : 0.0;
        return new BattleOutcome(outcomes, p1Total, p2Total, totals, winnerPlayerId, draw);
    }
}
