package com.ben10draft.auction;

import com.ben10draft.player.PlayerService;
import com.ben10draft.player.SupabaseJwtService;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auction")
public class AuctionController {

    private final AuctionService auctionService;
    private final SupabaseJwtService jwtService;
    private final PlayerService playerService;

    public AuctionController(AuctionService auctionService, SupabaseJwtService jwtService, PlayerService playerService) {
        this.auctionService = auctionService;
        this.jwtService = jwtService;
        this.playerService = playerService;
    }

    public record NameRequest(@Size(max = 24) String displayName, Integer maxPlayers, @Size(max = 64) String profileId) {}

    @GetMapping("/config")
    public AuctionConfigEntity getPublicConfig() {
        return auctionService.getActiveConfig();
    }

    @PostMapping("/rooms")
    public Map<String, Object> createRoom(
        @RequestHeader(value = "Authorization", required = false) String authHeader,
        @RequestBody(required = false) NameRequest req
    ) {
        int maxPlayers = (req != null && req.maxPlayers() != null) ? req.maxPlayers() : 8;
        String profileId = resolveProfileId(authHeader, req != null ? req.profileId() : null);
        var creds = auctionService.createRoom(req != null ? req.displayName() : null, maxPlayers, profileId);
        return Map.of(
            "roomCode", creds.roomCode(),
            "matchId", creds.matchId(),
            "playerId", creds.playerId(),
            "playerToken", creds.playerToken(),
            "invitePath", "/?auction=" + creds.roomCode()
        );
    }

    @PostMapping("/rooms/{roomCode}/join")
    public Map<String, Object> joinRoom(
        @RequestHeader(value = "Authorization", required = false) String authHeader,
        @PathVariable String roomCode,
        @RequestBody(required = false) NameRequest req
    ) {
        String profileId = resolveProfileId(authHeader, req != null ? req.profileId() : null);
        var creds = auctionService.joinRoom(roomCode, req != null ? req.displayName() : null, profileId);
        return Map.of(
            "roomCode", creds.roomCode(),
            "matchId", creds.matchId(),
            "playerId", creds.playerId(),
            "playerToken", creds.playerToken()
        );
    }

    private String resolveProfileId(String authHeader, String fallbackProfileId) {
        var verified = jwtService.verifyBearerHeader(authHeader);
        if (verified.isPresent()) {
            return playerService.syncGoogleUser(verified.get(), fallbackProfileId).profileId();
        }
        return fallbackProfileId;
    }
}
