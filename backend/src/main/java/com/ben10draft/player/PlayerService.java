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
        String email,
        String avatarUrl,
        boolean guest,
        String favoriteAlienId,
        long coins,
        int xp,
        int level,
        int nextLevelXp,
        int trophies,
        String rankTitle,
        int matchesPlayed,
        int wins,
        int losses,
        int draws,
        int currentStreak,
        int bestStreak
    ) {
        public static ProfileDto from(PlayerProfileEntity p) {
            int level = Math.max(1, 1 + (p.getXp() / 200));
            int nextLevelXp = level * 200;
            int trophies = Math.max(0, p.getWins() * 30 - p.getLosses() * 10);
            return new ProfileDto(
                p.getId(),
                p.getDisplayName(),
                p.getEmail(),
                p.getAvatarUrl(),
                p.isGuest(),
                p.getFavoriteAlienId(),
                p.getCoins(),
                p.getXp(),
                level,
                nextLevelXp,
                trophies,
                rankForTrophies(trophies),
                p.getMatchesPlayed(),
                p.getWins(),
                p.getLosses(),
                p.getDraws(),
                p.getCurrentStreak(),
                p.getBestStreak()
            );
        }

        private static String rankForTrophies(int trophies) {
            if (trophies >= 600) return "Arena 5 • Galactic Magister";
            if (trophies >= 300) return "Arena 4 • Plumber Legend";
            if (trophies >= 150) return "Arena 3 • Omnitrix Master";
            if (trophies >= 60) return "Arena 2 • Plumber Agent";
            return "Arena 1 • Galvan Recruit";
        }
    }

    @Transactional
    public ProfileDto syncGoogleUser(SupabaseJwtService.VerifiedUser user, String guestProfileId) {
        var existing = profileRepo.findByAuthUserId(user.authUserId());
        if (existing.isPresent()) {
            PlayerProfileEntity p = existing.get();
            p.setEmail(user.email());
            if (!user.avatarUrl().isBlank()) p.setAvatarUrl(user.avatarUrl());
            if (p.getDisplayName().equals("Omnitrix Hero") && !user.displayName().isBlank()) {
                p.setDisplayName(sanitizeName(user.displayName()));
            }
            p.setGuest(false);
            p.setUpdatedAt(Instant.now());
            return ProfileDto.from(profileRepo.save(p));
        }

        // Upgrade guest profile if present and not yet claimed by another Google account
        if (guestProfileId != null && !guestProfileId.isBlank()) {
            var guestOpt = profileRepo.findById(guestProfileId.trim());
            if (guestOpt.isPresent() && guestOpt.get().getAuthUserId() == null) {
                PlayerProfileEntity g = guestOpt.get();
                g.setAuthUserId(user.authUserId());
                g.setEmail(user.email());
                g.setAvatarUrl(user.avatarUrl());
                g.setDisplayName(sanitizeName(user.displayName()));
                g.setGuest(false);
                g.setUpdatedAt(Instant.now());
                return ProfileDto.from(profileRepo.save(g));
            }
        }

        PlayerProfileEntity created = new PlayerProfileEntity();
        created.setId(UUID.randomUUID().toString());
        created.setAuthUserId(user.authUserId());
        created.setEmail(user.email());
        created.setAvatarUrl(user.avatarUrl());
        created.setDisplayName(sanitizeName(user.displayName()));
        created.setGuest(false);
        created.setCoins(500);
        created.setFavoriteAlienId("heatblast");
        PlayerProfileEntity saved = profileRepo.save(created);

        CoinTransactionEntity tx = new CoinTransactionEntity();
        tx.setPlayerId(saved.getId());
        tx.setAmount(500);
        tx.setReason("Welcome Omnitrix Bonus");
        tx.setMode("SYSTEM");
        txRepo.save(tx);
        return ProfileDto.from(saved);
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
            created.setGuest(true);
            created.setFavoriteAlienId("heatblast");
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

    @Transactional
    public ProfileDto updateFavoriteAlien(String profileId, String alienId) {
        PlayerProfileEntity p = profileRepo.findById(profileId).orElse(null);
        if (p == null) return null;
        p.setFavoriteAlienId(alienId);
        p.setUpdatedAt(Instant.now());
        return ProfileDto.from(profileRepo.save(p));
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
