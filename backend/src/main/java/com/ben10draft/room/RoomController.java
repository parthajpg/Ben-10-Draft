package com.ben10draft.room;

import com.ben10draft.player.PlayerService;
import com.ben10draft.player.SupabaseJwtService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/rooms")
public class RoomController {

    private final RoomService roomService;
    private final SupabaseJwtService jwtService;
    private final PlayerService playerService;

    public RoomController(RoomService roomService, SupabaseJwtService jwtService, PlayerService playerService) {
        this.roomService = roomService;
        this.jwtService = jwtService;
        this.playerService = playerService;
    }

    public record CreateRoomRequest(
        @Size(max = 24) String displayName,
        @Min(10) @Max(120) Integer turnTimeoutSeconds,
        @Size(max = 64) String profileId,
        Integer maxPlayers
    ) {}

    public record JoinRoomRequest(@Size(max = 24) String displayName, @Size(max = 64) String profileId) {}

    @PostMapping
    public Map<String, Object> createRoom(
        @RequestHeader(value = "Authorization", required = false) String authHeader,
        @RequestBody(required = false) CreateRoomRequest req
    ) {
        String name = req != null ? req.displayName() : null;
        Integer timeout = req != null ? req.turnTimeoutSeconds() : null;
        String profileId = resolveProfileId(authHeader, req != null ? req.profileId() : null);
        Integer maxPlayers = req != null ? req.maxPlayers() : null;
        var creds = roomService.createRoom(name, timeout, profileId, maxPlayers);
        return Map.of(
            "roomCode", creds.roomCode(),
            "matchId", creds.matchId(),
            "playerId", creds.playerId(),
            "playerToken", creds.playerToken(),
            "invitePath", "/?room=" + creds.roomCode()
        );
    }

    @PostMapping("/{roomCode}/join")
    public Map<String, Object> joinRoom(
        @RequestHeader(value = "Authorization", required = false) String authHeader,
        @PathVariable String roomCode,
        @RequestBody(required = false) JoinRoomRequest req
    ) {
        String name = req != null ? req.displayName() : null;
        String profileId = resolveProfileId(authHeader, req != null ? req.profileId() : null);
        var creds = roomService.joinRoom(roomCode, name, profileId);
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
