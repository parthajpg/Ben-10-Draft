package com.ben10draft.admin;

import com.ben10draft.ai.AuctionMatchupVerdictEntity;
import com.ben10draft.ai.AuctionMatchupVerdictRepository;
import com.ben10draft.alien.*;
import com.ben10draft.auction.AuctionConfigEntity;
import com.ben10draft.auction.AuctionConfigRepository;
import com.ben10draft.common.ApiException;
import com.ben10draft.common.Rarity;
import com.ben10draft.lore.AlienLoreEntity;
import com.ben10draft.lore.AlienLoreRepository;
import com.ben10draft.security.AdminAuthService;
import com.ben10draft.storage.AssetStorageService;
import com.ben10draft.universe.UniverseEntity;
import com.ben10draft.universe.UniverseRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminAuthService authService;
    private final UniverseRepository universeRepository;
    private final AlienRepository alienRepository;
    private final AuditLogRepository auditLogRepository;
    private final AssetStorageService storageService;
    private final AuctionConfigRepository auctionConfigRepository;
    private final AlienLoreRepository alienLoreRepository;
    private final AuctionMatchupVerdictRepository verdictRepository;

    public AdminController(
        AdminAuthService authService,
        UniverseRepository universeRepository,
        AlienRepository alienRepository,
        AuditLogRepository auditLogRepository,
        AssetStorageService storageService,
        AuctionConfigRepository auctionConfigRepository,
        AlienLoreRepository alienLoreRepository,
        AuctionMatchupVerdictRepository verdictRepository
    ) {
        this.authService = authService;
        this.universeRepository = universeRepository;
        this.alienRepository = alienRepository;
        this.auditLogRepository = auditLogRepository;
        this.storageService = storageService;
        this.auctionConfigRepository = auctionConfigRepository;
        this.alienLoreRepository = alienLoreRepository;
        this.verdictRepository = verdictRepository;
    }

    public record LoginRequest(@NotBlank String username, @NotBlank String password) {}

    public record UniverseRequest(
        @NotBlank @Size(max = 64) String id,
        @NotBlank @Size(max = 100) String name,
        @NotBlank String description,
        @NotBlank String accentColor,
        @NotBlank String bgColor,
        String logoPath,
        String backgroundPath,
        boolean enabled,
        boolean published
    ) {}

    public record AlienRequest(
        @NotBlank @Size(max = 64) String id,
        @NotBlank @Size(max = 80) String name,
        @NotBlank String universeId,
        @NotNull Rarity rarity,
        @NotBlank String description,
        @NotBlank String specialAbility,
        @NotBlank String strengths,
        @NotBlank String weaknesses,
        @Min(0) @Max(100) int iq,
        @Min(0) @Max(100) int strength,
        @Min(0) @Max(100) int speed,
        @Min(0) @Max(100) int durability,
        @Min(0) @Max(100) int battleIq,
        @Min(0) @Max(100) int specialAbilityScore,
        String portraitPath,
        String battleArtPath,
        boolean active,
        boolean published
    ) {}

    @PostMapping("/auth/login")
    public Map<String, Object> login(@Valid @RequestBody LoginRequest req) {
        String token = authService.authenticate(req.username(), req.password());
        if (token == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid admin username or password.");
        }
        return Map.of("token", token, "username", req.username().trim(), "role", "ADMIN");
    }

    @GetMapping("/dashboard")
    @Transactional(readOnly = true)
    public Map<String, Object> dashboard() {
        List<UniverseEntity> universes = universeRepository.findAllByOrderByUpdatedAtDesc();
        List<AlienEntity> aliens = alienRepository.findAll();
        Map<String, Long> rarityDist = new LinkedHashMap<>();
        for (Rarity r : Rarity.values()) rarityDist.put(r.name(), 0L);
        for (AlienEntity a : aliens) {
            rarityDist.merge(a.getRarity().name(), 1L, Long::sum);
        }
        long publishedUniverses = universes.stream().filter(u -> u.isPublished() && u.isEnabled()).count();
        long publishedAliens = aliens.stream().filter(a -> a.isPublished() && a.isActive()).count();

        return Map.of(
            "totalUniverses", universes.size(),
            "publishedUniverses", publishedUniverses,
            "totalAliens", aliens.size(),
            "publishedAliens", publishedAliens,
            "rarityDistribution", rarityDist,
            "recentAliens", alienRepository.findTop5ByOrderByUpdatedAtDesc().stream().map(AlienDto::from).toList(),
            "recentUniverses", universes.stream().limit(5).toList(),
            "auditLogs", auditLogRepository.findTop20ByOrderByCreatedAtDesc()
        );
    }

    @GetMapping("/universes")
    public List<UniverseEntity> listUniverses() {
        return universeRepository.findAllByOrderByUpdatedAtDesc();
    }

    @PostMapping("/universes")
    @Transactional
    public UniverseEntity createUniverse(@Valid @RequestBody UniverseRequest req, HttpServletRequest http) {
        String id = slugify(req.id());
        if (universeRepository.existsById(id)) {
            throw new ApiException(HttpStatus.CONFLICT, "UNIVERSE_EXISTS", "Universe already exists: " + id);
        }
        UniverseEntity u = new UniverseEntity();
        u.setId(id);
        u.setSlug(id);
        applyUniverse(u, req);
        UniverseEntity saved = universeRepository.save(u);
        audit(http, "CREATE_UNIVERSE", "UNIVERSE", id, "Created universe " + saved.getName());
        return saved;
    }

    @PutMapping("/universes/{id}")
    @Transactional
    public UniverseEntity updateUniverse(@PathVariable String id, @Valid @RequestBody UniverseRequest req, HttpServletRequest http) {
        UniverseEntity u = universeRepository.findById(id)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "UNIVERSE_NOT_FOUND", "Universe not found: " + id));
        applyUniverse(u, req);
        u.setContentVersion(u.getContentVersion() + 1);
        UniverseEntity saved = universeRepository.save(u);
        audit(http, "UPDATE_UNIVERSE", "UNIVERSE", id, "Updated universe " + saved.getName());
        return saved;
    }

    @PostMapping("/universes/{id}/publish")
    @Transactional
    public UniverseEntity publishUniverse(@PathVariable String id, @RequestParam(defaultValue = "true") boolean published, HttpServletRequest http) {
        UniverseEntity u = universeRepository.findById(id)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "UNIVERSE_NOT_FOUND", "Universe not found: " + id));
        u.setPublished(published);
        u.setContentVersion(u.getContentVersion() + 1);
        u.setUpdatedAt(Instant.now());
        UniverseEntity saved = universeRepository.save(u);
        audit(http, published ? "PUBLISH_UNIVERSE" : "UNPUBLISH_UNIVERSE", "UNIVERSE", id, "v" + saved.getContentVersion());
        return saved;
    }

    @DeleteMapping("/universes/{id}")
    @Transactional
    public Map<String, Object> deleteUniverse(@PathVariable String id, HttpServletRequest http) {
        UniverseEntity u = universeRepository.findById(id)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "UNIVERSE_NOT_FOUND", "Universe not found: " + id));
        long refs = alienRepository.countByUniverseId(id);
        if (refs > 0) {
            u.setEnabled(false);
            u.setPublished(false);
            u.setUpdatedAt(Instant.now());
            universeRepository.save(u);
            audit(http, "DISABLE_UNIVERSE", "UNIVERSE", id, "Disabled instead of delete (referenced by " + refs + " aliens)");
            return Map.of("deleted", false, "disabled", true, "message", "Universe has aliens; safely disabled.");
        }
        universeRepository.delete(u);
        audit(http, "DELETE_UNIVERSE", "UNIVERSE", id, "Deleted empty universe");
        return Map.of("deleted", true);
    }

    @GetMapping("/aliens")
    @Transactional(readOnly = true)
    public List<AlienDto> listAllAliens() {
        return alienRepository.findAll().stream().map(AlienDto::from).toList();
    }

    @PostMapping("/aliens")
    @Transactional
    public AlienDto createAlien(@Valid @RequestBody AlienRequest req, HttpServletRequest http) {
        String id = slugify(req.id());
        if (alienRepository.existsById(id)) {
            throw new ApiException(HttpStatus.CONFLICT, "ALIEN_EXISTS", "Alien already exists: " + id);
        }
        UniverseEntity u = universeRepository.findById(req.universeId())
            .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "INVALID_UNIVERSE", "Universe not found: " + req.universeId()));

        AlienEntity a = new AlienEntity();
        a.setId(id);
        applyAlien(a, u, req);
        AlienEntity saved = alienRepository.save(a);
        audit(http, "CREATE_ALIEN", "ALIEN", id, "Added " + saved.getName() + " (" + saved.getRarity() + ")");
        return AlienDto.from(saved);
    }

    @PutMapping("/aliens/{id}")
    @Transactional
    public AlienDto updateAlien(@PathVariable String id, @Valid @RequestBody AlienRequest req, HttpServletRequest http) {
        AlienEntity a = alienRepository.findById(id)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ALIEN_NOT_FOUND", "Alien not found: " + id));
        UniverseEntity u = universeRepository.findById(req.universeId())
            .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "INVALID_UNIVERSE", "Universe not found: " + req.universeId()));

        applyAlien(a, u, req);
        AlienEntity saved = alienRepository.save(a);
        audit(http, "UPDATE_ALIEN", "ALIEN", id, "Updated " + saved.getName() + " (" + saved.getRarity() + ")");
        return AlienDto.from(saved);
    }

    @DeleteMapping("/aliens/{id}")
    @Transactional
    public Map<String, Object> deleteAlien(@PathVariable String id, HttpServletRequest http) {
        AlienEntity a = alienRepository.findById(id)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ALIEN_NOT_FOUND", "Alien not found: " + id));
        a.setActive(false);
        a.setPublished(false);
        alienRepository.save(a);
        audit(http, "DISABLE_ALIEN", "ALIEN", id, "Safely deactivated alien " + a.getName());
        return Map.of("disabled", true, "id", id);
    }

    @PostMapping("/assets/upload")
    public AssetStorageService.StoredAsset uploadAsset(
        @RequestParam(defaultValue = "aliens") String folder,
        @RequestParam("file") MultipartFile file,
        HttpServletRequest http
    ) {
        var stored = storageService.storeImage(folder, file);
        audit(http, "UPLOAD_ASSET", "ASSET", stored.publicPath(), "Uploaded " + stored.sizeBytes() + " bytes");
        return stored;
    }

    public record AuctionConfigRequest(
        boolean enabled,
        @Min(100) @Max(100000) int startingBudget,
        @Min(1) @Max(10000) int startingBid,
        @Min(1) @Max(5000) int minIncrement,
        @Min(5) @Max(120) int auctionDurationSeconds,
        @Min(1) @Max(10) int aliensPerPlayer,
        boolean allowDuplicateAcrossMatches,
        @NotBlank String aiProvider,
        @NotBlank String aiModel
    ) {}

    public record LoreRequest(
        @NotBlank String continuity,
        @NotBlank String canonicalAbilities,
        @NotBlank String demonstratedFeats,
        @NotBlank String weaknesses,
        @NotBlank String limitations,
        @NotBlank String notableFights,
        @NotBlank String transformations,
        @NotBlank String sourceReferences
    ) {}

    public record VerdictReviewRequest(
        @NotBlank String verdict,
        @NotBlank String explanation
    ) {}

    @GetMapping("/auction/config")
    public AuctionConfigEntity getAuctionConfig() {
        return auctionConfigRepository.findById("default").orElseGet(AuctionConfigEntity::new);
    }

    @PutMapping("/auction/config")
    @Transactional
    public AuctionConfigEntity updateAuctionConfig(@Valid @RequestBody AuctionConfigRequest req, HttpServletRequest http) {
        AuctionConfigEntity cfg = auctionConfigRepository.findById("default").orElseGet(AuctionConfigEntity::new);
        cfg.setEnabled(req.enabled());
        cfg.setStartingBudget(req.startingBudget());
        cfg.setStartingBid(req.startingBid());
        cfg.setMinIncrement(req.minIncrement());
        cfg.setAuctionDurationSeconds(req.auctionDurationSeconds());
        cfg.setAliensPerPlayer(req.aliensPerPlayer());
        cfg.setAllowDuplicateAcrossMatches(req.allowDuplicateAcrossMatches());
        cfg.setAiProvider(req.aiProvider().trim().toUpperCase(Locale.ROOT));
        cfg.setAiModel(req.aiModel().trim());
        AuctionConfigEntity saved = auctionConfigRepository.save(cfg);
        audit(http, "UPDATE_AUCTION_CONFIG", "AUCTION", "default", "Updated auction config & AI provider " + saved.getAiProvider());
        return saved;
    }

    @GetMapping("/lore")
    public List<AlienLoreEntity> listLore() {
        return alienLoreRepository.findAll();
    }

    @PutMapping("/lore/{alienId}")
    @Transactional
    public AlienLoreEntity upsertLore(@PathVariable String alienId, @Valid @RequestBody LoreRequest req, HttpServletRequest http) {
        AlienLoreEntity lore = alienLoreRepository.findById(alienId).orElseGet(() -> {
            AlienLoreEntity e = new AlienLoreEntity();
            e.setAlienId(alienId);
            return e;
        });
        lore.setContinuity(req.continuity().trim());
        lore.setCanonicalAbilities(req.canonicalAbilities().trim());
        lore.setDemonstratedFeats(req.demonstratedFeats().trim());
        lore.setWeaknesses(req.weaknesses().trim());
        lore.setLimitations(req.limitations().trim());
        lore.setNotableFights(req.notableFights().trim());
        lore.setTransformations(req.transformations().trim());
        lore.setSourceReferences(req.sourceReferences().trim());
        lore.setUpdatedAt(Instant.now());
        AlienLoreEntity saved = alienLoreRepository.save(lore);
        audit(http, "UPDATE_ALIEN_LORE", "LORE", alienId, "Updated canon lore for " + alienId);
        return saved;
    }

    @GetMapping("/auction/verdicts")
    public List<AuctionMatchupVerdictEntity> listVerdicts() {
        return verdictRepository.findAll();
    }

    @PostMapping("/auction/verdicts/{id}/review")
    @Transactional
    public AuctionMatchupVerdictEntity reviewVerdict(
        @PathVariable UUID id,
        @Valid @RequestBody VerdictReviewRequest req,
        HttpServletRequest http
    ) {
        AuctionMatchupVerdictEntity v = verdictRepository.findById(id)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "VERDICT_NOT_FOUND", "Verdict not found"));
        String normalized = req.verdict().trim().toUpperCase(Locale.ROOT);
        if (!Set.of("PLAYER_1_WIN", "PLAYER_2_WIN", "DRAW", "NEEDS_REVIEW").contains(normalized)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_VERDICT", "Invalid verdict outcome");
        }
        v.setVerdict(normalized);
        v.setExplanation(req.explanation().trim());
        v.setReviewedByAdmin(true);
        AuctionMatchupVerdictEntity saved = verdictRepository.save(v);
        audit(http, "REVIEW_VERDICT", "VERDICT", id.toString(), "Set verdict=" + normalized);
        return saved;
    }

    private void applyUniverse(UniverseEntity u, UniverseRequest req) {
        u.setName(req.name().trim());
        u.setDescription(req.description().trim());
        u.setAccentColor(req.accentColor().trim());
        u.setBgColor(req.bgColor().trim());
        u.setLogoPath(req.logoPath());
        u.setBackgroundPath(req.backgroundPath());
        u.setEnabled(req.enabled());
        u.setPublished(req.published());
        u.setUpdatedAt(Instant.now());
    }

    private void applyAlien(AlienEntity a, UniverseEntity u, AlienRequest req) {
        a.setName(req.name().trim());
        a.setUniverseId(u.getId());
        a.setSeries(u.getName());
        a.setRarity(req.rarity());
        a.setDescription(req.description().trim());
        a.setSpecialAbility(req.specialAbility().trim());
        a.setStrengths(req.strengths().trim());
        a.setWeaknesses(req.weaknesses().trim());
        a.setActive(req.active());
        a.setPublished(req.published());
        a.setUpdatedAt(Instant.now());

        AlienStatsEntity stats = a.getStats();
        if (stats == null) {
            stats = new AlienStatsEntity();
            stats.setAlien(a);
            a.setStats(stats);
        }
        stats.setIq(req.iq());
        stats.setStrength(req.strength());
        stats.setSpeed(req.speed());
        stats.setDurability(req.durability());
        stats.setBattleIq(req.battleIq());
        stats.setSpecialAbilityScore(req.specialAbilityScore());

        AlienAssetEntity asset = a.getAsset();
        if (asset == null) {
            asset = new AlienAssetEntity();
            asset.setId(UUID.randomUUID());
            asset.setAlien(a);
            a.setAsset(asset);
        }
        String existingPortrait = asset.getPortraitPath();
        String p = (req.portraitPath() != null && !req.portraitPath().isBlank())
            ? req.portraitPath().trim()
            : (existingPortrait != null && !existingPortrait.isBlank() ? existingPortrait : "assets/aliens/" + a.getId() + ".svg");
        String b = (req.battleArtPath() != null && !req.battleArtPath().isBlank())
            ? req.battleArtPath().trim() : p;
        asset.setPortraitPath(p);
        asset.setBattleArtPath(b);
        asset.setDownloadStatus(p.startsWith("uploads/") || !p.endsWith(".svg") ? "DOWNLOADED" : "PLACEHOLDER");
    }

    private void audit(HttpServletRequest req, String action, String type, String targetId, String details) {
        String actor = String.valueOf(req.getAttribute("adminUser"));
        auditLogRepository.save(new AuditLogEntity(actor, action, type, targetId, details));
    }

    private String slugify(String raw) {
        return raw.trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9-]+", "-").replaceAll("^-|-$", "");
    }
}
