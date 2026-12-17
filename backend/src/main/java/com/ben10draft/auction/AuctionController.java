package com.ben10draft.auction;

import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auction")
public class AuctionController {

    private final AuctionService auctionService;

    public AuctionController(AuctionService auctionService) {
        this.auctionService = auctionService;
    }

    public record NameRequest(@Size(max = 24) String displayName, Integer maxPlayers, @Size(max = 64) String profileId) {}

    @GetMapping("/config")
    public AuctionConfigEntity getPublicConfig() {
        return auctionService.getActiveConfig();
    }

    @PostMapping("/rooms")
    public Map<String, Object> createRoom(@RequestBody(required = false) NameRequest req) {
        int maxPlayers = (req != null && req.maxPlayers() != null) ? req.maxPlayers() : 8;
        var creds = auctionService.createRoom(req != null ? req.displayName() : null, maxPlayers, req != null ? req.profileId() : null);
        return Map.of(
            "roomCode", creds.roomCode(),
            "matchId", creds.matchId(),
            "playerId", creds.playerId(),
            "playerToken", creds.playerToken(),
            "invitePath", "/?auction=" + creds.roomCode()
        );
    }

    @PostMapping("/rooms/{roomCode}/join")
    public Map<String, Object> joinRoom(@PathVariable String roomCode, @RequestBody(required = false) NameRequest req) {
        var creds = auctionService.joinRoom(roomCode, req != null ? req.displayName() : null, req != null ? req.profileId() : null);
        return Map.of(
            "roomCode", creds.roomCode(),
            "matchId", creds.matchId(),
            "playerId", creds.playerId(),
            "playerToken", creds.playerToken()
        );
    }
}
