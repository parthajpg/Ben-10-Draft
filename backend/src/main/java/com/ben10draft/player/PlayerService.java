package com.ben10draft.player;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class PlayerService {

    private final PlayerProfileRepository profileRepo;
    private final CoinTransactionRepository txRepo;

    public PlayerService(PlayerProfileRepository profileRepo, CoinTransactionRepository txRepo) {
        this.profileRepo = profileRepo;
        this.txRepo = txRepo;
    }

    public record ProfileDto(
        String profileId,
        String displayName,
        long coins,
        int xp,
        String rankTitle,
        int matchesPlayed,
        int wins,
        int losses,
        int draws,
        int currentStreak,
        int bestStreak
    ) {
        public static ProfileDto from(PlayerProfileEntity p) {
            return new ProfileDto(
                p.getId(),
                p.getDisplayName(),
                p.getCoins(),
                p.getXp(),
                rankForXp(p.getXp()),
                p.getMatchesPlayed(),
                p.getWins(),
                p.getLosses(),
                p.getDraws(),
                p.getCurrentStreak(),
                p.getBestStreak()
            );
        }

        private static String rankForXp(int xp) {
            if (xp >= 2000) return "Galactic Magister";
            if (xp >= 1000) return "Plumber Legend";
            if (xp >= 500) return "Omnitrix Master";
            if (xp >= 200) return "Plumber Agent";
            return "Recruit";
        }
    }

    @Transactional
    public ProfileDto getOrCreateSession(String profileId, String displayName) {
        String id = (profileId != null && !profileId.isBlank()) ? profileId.trim() : UUID.randomUUID().toString();
        if (id.length() > 64) id = id.substring(0, 64);
        String name = sanitizeName(displayName);

        final String finalId = id;
        PlayerProfileEntity entity = profileRepo.findById(finalId).orElseGet(() -> {
            PlayerProfileEntity created = new PlayerProfileEntity();
            created.setId(finalId);
            created.setDisplayName(name);
            created.setCoins(500);
            PlayerProfileEntity saved = profileRepo.save(created);

            CoinTransactionEntity tx = new CoinTransactionEntity();
            tx.setPlayerId(finalId);
            tx.setAmount(500);
            tx.setReason("Welcome Omnitrix Bonus");
            tx.setMode("SYSTEM");
            txRepo.save(tx);
            return saved;
        });

        if (displayName != null && !displayName.isBlank() && !entity.getDisplayName().equals(name)) {
            entity.setDisplayName(name);
            entity.setUpdatedAt(Instant.now());
            entity = profileRepo.save(entity);
        }
        return ProfileDto.from(entity);
    }

    public ProfileDto getProfile(String profileId) {
        return profileRepo.findById(profileId).map(ProfileDto::from).orElse(null);
    }

    public List<CoinTransactionEntity> getTransactions(String profileId) {
        return txRepo.findTop25ByPlayerIdOrderByCreatedAtDesc(profileId);
    }

    public List<ProfileDto> getLeaderboard() {
        return profileRepo.findTop20ByOrderByWinsDescXpDesc().stream().map(ProfileDto::from).toList();
    }

    @Transactional
    public void awardMatchOutcome(
        String profileId,
        String displayName,
        String mode,
        String matchId,
        boolean won,
        boolean draw
    ) {
        if (profileId == null || profileId.isBlank()) return;
        getOrCreateSession(profileId, displayName);
        PlayerProfileEntity p = profileRepo.findById(profileId).orElse(null);
        if (p == null) return;

        long coinReward = won ? 150 : (draw ? 75 : 40);
        int xpReward = won ? 100 : (draw ? 50 : 30);
        String reason = won ? mode + " Victory Reward" : (draw ? mode + " Draw Reward" : mode + " Participation Reward");

        p.setCoins(p.getCoins() + coinReward);
        p.setXp(p.getXp() + xpReward);
        p.setMatchesPlayed(p.getMatchesPlayed() + 1);
        if (won) {
            p.setWins(p.getWins() + 1);
            p.setCurrentStreak(p.getCurrentStreak() + 1);
            if (p.getCurrentStreak() > p.getBestStreak()) {
                p.setBestStreak(p.getCurrentStreak());
            }
        } else if (draw) {
            p.setDraws(p.getDraws() + 1);
        } else {
            p.setLosses(p.getLosses() + 1);
            p.setCurrentStreak(0);
        }
        p.setUpdatedAt(Instant.now());
        profileRepo.save(p);

        CoinTransactionEntity tx = new CoinTransactionEntity();
        tx.setPlayerId(p.getId());
        tx.setAmount(coinReward);
        tx.setReason(reason);
        tx.setMode(mode);
        tx.setMatchId(matchId);
        txRepo.save(tx);
    }

    private String sanitizeName(String raw) {
        if (raw == null || raw.isBlank()) return "Omnitrix Hero";
        String t = raw.trim();
        return t.length() > 32 ? t.substring(0, 32) : t;
    }
}
