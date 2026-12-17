package com.ben10draft.player;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/players")
public class PlayerController {

    private final PlayerService playerService;
    private final SupabaseJwtService jwtService;

    public PlayerController(PlayerService playerService, SupabaseJwtService jwtService) {
        this.playerService = playerService;
        this.jwtService = jwtService;
    }

    public record SessionRequest(String profileId, String displayName) {}
    public record FavoriteRequest(String alienId, String profileId) {}

    @PostMapping("/session")
    public PlayerService.ProfileDto upsertSession(
        @RequestHeader(value = "Authorization", required = false) String authHeader,
        @RequestBody(required = false) SessionRequest req
    ) {
        var verified = jwtService.verifyBearerHeader(authHeader);
        if (verified.isPresent()) {
            return playerService.syncGoogleUser(verified.get(), req != null ? req.profileId() : null);
        }
        return playerService.getOrCreateSession(
            req != null ? req.profileId() : null,
            req != null ? req.displayName() : null
        );
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        var verified = jwtService.verifyBearerHeader(authHeader);
        if (verified.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Google sign-in required."));
        }
        var profile = playerService.syncGoogleUser(verified.get(), null);
        return ResponseEntity.ok(Map.of(
            "profile", profile,
            "transactions", playerService.getTransactions(profile.profileId())
        ));
    }

    @PutMapping("/favorite")
    public ResponseEntity<?> setFavorite(
        @RequestHeader(value = "Authorization", required = false) String authHeader,
        @RequestBody FavoriteRequest req
    ) {
        String targetId = req.profileId();
        var verified = jwtService.verifyBearerHeader(authHeader);
        if (verified.isPresent()) {
            targetId = playerService.syncGoogleUser(verified.get(), req.profileId()).profileId();
        }
        if (targetId == null || targetId.isBlank() || req.alienId() == null || req.alienId().isBlank()) {
            return ResponseEntity.badRequest().build();
        }
        var updated = playerService.updateFavoriteAlien(targetId, req.alienId().trim());
        return updated == null ? ResponseEntity.notFound().build() : ResponseEntity.ok(updated);
    }

    @GetMapping("/leaderboard")
    public List<PlayerService.ProfileDto> leaderboard() {
        return playerService.getLeaderboard();
    }

    @GetMapping("/{profileId}")
    public ResponseEntity<?> getProfile(@PathVariable String profileId) {
        var profile = playerService.getProfile(profileId);
        if (profile == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(Map.of(
            "profile", profile,
            "transactions", playerService.getTransactions(profileId)
        ));
    }
}
