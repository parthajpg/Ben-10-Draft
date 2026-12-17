package com.ben10draft.player;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/players")
public class PlayerController {

    private final PlayerService playerService;

    public PlayerController(PlayerService playerService) {
        this.playerService = playerService;
    }

    public record SessionRequest(String profileId, String displayName) {}

    @PostMapping("/session")
    public PlayerService.ProfileDto upsertSession(@RequestBody(required = false) SessionRequest req) {
        return playerService.getOrCreateSession(
            req != null ? req.profileId() : null,
            req != null ? req.displayName() : null
        );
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
