package com.ben10draft.history;

import com.ben10draft.auction.AuctionRoom;
import com.ben10draft.battle.BattleCalculator;
import com.ben10draft.player.PlayerService;
import com.ben10draft.room.Room;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class HistoryService {

    public record MatchSummary(
        String matchId,
        String mode,
        String roomCode,
        String player1Name,
        String player2Name,
        double player1Points,
        double player2Points,
        String playersSummary,
        String winnerName,
        boolean draw,
        Instant completedAt
    ) {}

    private final MatchHistoryRepository historyRepo;
    private final MatchHistoryParticipantRepository participantRepo;
    private final PlayerService playerService;

    public HistoryService(
        MatchHistoryRepository historyRepo,
        MatchHistoryParticipantRepository participantRepo,
        PlayerService playerService
    ) {
        this.historyRepo = historyRepo;
        this.participantRepo = participantRepo;
        this.playerService = playerService;
    }

    public void recordMatch(Room room, BattleCalculator.BattleOutcome outcome) {
        String p1Name = room.player1 != null ? room.player1.displayName : "Player 1";
        String p2Name = room.player2 != null ? room.player2.displayName : "Player 2";
        String winnerName = null;
        if (!outcome.draw() && outcome.winnerPlayerId() != null) {
            winnerName = room.player1 != null && outcome.winnerPlayerId().equals(room.player1.playerId)
                ? p1Name : p2Name;
        }
        String summary = p1Name + " (" + outcome.player1TotalPoints() + ") vs " + p2Name + " (" + outcome.player2TotalPoints() + ")";

        MatchHistoryEntity e = new MatchHistoryEntity();
        e.setMatchId(room.matchId);
        e.setMode("DRAFT");
        e.setRoomCode(room.roomCode);
        e.setPlayer1Name(p1Name);
        e.setPlayer2Name(p2Name);
        e.setPlayer1Points(outcome.player1TotalPoints());
        e.setPlayer2Points(outcome.player2TotalPoints());
        e.setPlayersSummary(summary);
        e.setWinnerName(winnerName);
        e.setDraw(outcome.draw());
        MatchHistoryEntity saved = historyRepo.save(e);

        if (room.player1 != null) {
            boolean p1Won = !outcome.draw() && room.player1.playerId.equals(outcome.winnerPlayerId());
            if (room.player1.profileId != null && !room.player1.profileId.isBlank()) {
                MatchHistoryParticipantEntity part = new MatchHistoryParticipantEntity();
                part.setHistoryId(saved.getId());
                part.setProfileId(room.player1.profileId);
                part.setWon(p1Won);
                participantRepo.save(part);
            }
            playerService.awardMatchOutcome(room.player1.profileId, p1Name, "DRAFT", room.matchId, p1Won, outcome.draw());
        }
        if (room.player2 != null) {
            boolean p2Won = !outcome.draw() && room.player2.playerId.equals(outcome.winnerPlayerId());
            if (room.player2.profileId != null && !room.player2.profileId.isBlank()) {
                MatchHistoryParticipantEntity part = new MatchHistoryParticipantEntity();
                part.setHistoryId(saved.getId());
                part.setProfileId(room.player2.profileId);
                part.setWon(p2Won);
                participantRepo.save(part);
            }
            playerService.awardMatchOutcome(room.player2.profileId, p2Name, "DRAFT", room.matchId, p2Won, outcome.draw());
        }
    }

    public void recordAuctionMatch(AuctionRoom room) {
        if (room.players.isEmpty()) return;
        String p1Name = room.players.get(0).displayName;
        String p2Name = room.players.size() > 1 ? room.players.get(1).displayName : "Opponent";
        String winnerName = null;
        if (!room.isDraw && room.winnerPlayerId != null) {
            var w = room.findById(room.winnerPlayerId);
            if (w != null) winnerName = w.displayName;
        }
        String playersSummary = room.players.stream()
            .map(p -> p.displayName + " (" + room.playerWins.getOrDefault(p.playerId, 0) + "W)")
            .collect(Collectors.joining(" vs "));

        MatchHistoryEntity e = new MatchHistoryEntity();
        e.setMatchId(room.matchId.toString());
        e.setMode("AUCTION");
        e.setRoomCode(room.roomCode);
        e.setPlayer1Name(p1Name);
        e.setPlayer2Name(p2Name);
        e.setPlayer1Points(room.player1Wins);
        e.setPlayer2Points(room.player2Wins);
        e.setPlayersSummary(playersSummary);
        e.setWinnerName(winnerName);
        e.setDraw(room.isDraw);
        MatchHistoryEntity saved = historyRepo.save(e);

        for (AuctionRoom.PlayerSlot p : room.players) {
            boolean won = !room.isDraw && p.playerId.equals(room.winnerPlayerId);
            if (p.profileId != null && !p.profileId.isBlank()) {
                MatchHistoryParticipantEntity part = new MatchHistoryParticipantEntity();
                part.setHistoryId(saved.getId());
                part.setProfileId(p.profileId);
                part.setWon(won);
                participantRepo.save(part);
            }
            playerService.awardMatchOutcome(
                p.profileId, p.displayName, "AUCTION", room.matchId.toString(), won, room.isDraw
            );
        }
    }

    public List<MatchSummary> getRecentMatches() {
        return historyRepo.findTop50ByOrderByCompletedAtDesc().stream().map(this::toSummary).toList();
    }

    public List<MatchSummary> getMatchesForProfile(String profileId) {
        var ids = participantRepo.findByProfileId(profileId).stream()
            .map(MatchHistoryParticipantEntity::getHistoryId)
            .collect(Collectors.toSet());
        if (ids.isEmpty()) return List.of();
        return historyRepo.findAllById(ids).stream()
            .sorted((a, b) -> b.getCompletedAt().compareTo(a.getCompletedAt()))
            .limit(30)
            .map(this::toSummary)
            .toList();
    }

    private MatchSummary toSummary(MatchHistoryEntity e) {
        return new MatchSummary(
            e.getMatchId(),
            e.getMode(),
            e.getRoomCode(),
            e.getPlayer1Name(),
            e.getPlayer2Name(),
            e.getPlayer1Points(),
            e.getPlayer2Points(),
            e.getPlayersSummary(),
            e.getWinnerName(),
            e.isDraw(),
            e.getCompletedAt()
        );
    }
}
