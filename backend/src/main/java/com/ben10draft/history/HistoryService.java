package com.ben10draft.history;

import com.ben10draft.battle.BattleCalculator;
import com.ben10draft.room.Room;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

@Service
public class HistoryService {

    public record MatchSummary(
        String matchId,
        String roomCode,
        String player1Name,
        String player2Name,
        double player1Points,
        double player2Points,
        String winnerName,
        boolean draw,
        Instant completedAt
    ) {}

    private final List<MatchSummary> recentMatches = new CopyOnWriteArrayList<>();

    public void recordMatch(Room room, BattleCalculator.BattleOutcome outcome) {
        String p1Name = room.player1 != null ? room.player1.displayName : "Player 1";
        String p2Name = room.player2 != null ? room.player2.displayName : "Player 2";
        String winnerName = null;
        if (!outcome.draw() && outcome.winnerPlayerId() != null) {
            winnerName = room.player1 != null && outcome.winnerPlayerId().equals(room.player1.playerId)
                ? p1Name : p2Name;
        }
        recentMatches.add(0, new MatchSummary(
            room.matchId,
            room.roomCode,
            p1Name,
            p2Name,
            outcome.player1TotalPoints(),
            outcome.player2TotalPoints(),
            winnerName,
            outcome.draw(),
            Instant.now()
        ));
        if (recentMatches.size() > 50) {
            recentMatches.remove(recentMatches.size() - 1);
        }
    }

    public List<MatchSummary> getRecentMatches() {
        return List.copyOf(recentMatches);
    }
}
