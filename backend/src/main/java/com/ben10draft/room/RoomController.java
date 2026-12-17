package com.ben10draft.room;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/rooms")
public class RoomController {

    private final RoomService roomService;

    public RoomController(RoomService roomService) {
        this.roomService = roomService;
    }

    public record CreateRoomRequest(
        @Size(max = 24) String displayName,
        @Min(10) @Max(120) Integer turnTimeoutSeconds,
        @Size(max = 64) String profileId
    ) {}

    public record JoinRoomRequest(@Size(max = 24) String displayName, @Size(max = 64) String profileId) {}

    @PostMapping
    public Map<String, Object> createRoom(@RequestBody(required = false) CreateRoomRequest req) {
        String name = req != null ? req.displayName() : null;
        Integer timeout = req != null ? req.turnTimeoutSeconds() : null;
        String profileId = req != null ? req.profileId() : null;
        var creds = roomService.createRoom(name, timeout, profileId);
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
        @PathVariable String roomCode,
        @RequestBody(required = false) JoinRoomRequest req
    ) {
        String name = req != null ? req.displayName() : null;
        String profileId = req != null ? req.profileId() : null;
        var creds = roomService.joinRoom(roomCode, name, profileId);
        return Map.of(
            "roomCode", creds.roomCode(),
            "matchId", creds.matchId(),
            "playerId", creds.playerId(),
            "playerToken", creds.playerToken()
        );
    }
}
