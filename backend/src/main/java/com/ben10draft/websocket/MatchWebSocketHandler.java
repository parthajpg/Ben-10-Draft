package com.ben10draft.websocket;

import com.ben10draft.common.ApiException;
import com.ben10draft.common.Category;
import com.ben10draft.room.Room;
import com.ben10draft.room.RoomService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.*;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class MatchWebSocketHandler extends TextWebSocketHandler {

    private record SessionBinding(String roomCode, String playerId, String playerToken) {}

    private final RoomService roomService;
    private final ObjectMapper objectMapper;
    private final Map<String, WebSocketSession> sessionsById = new ConcurrentHashMap<>();
    private final Map<String, SessionBinding> bindingsBySessionId = new ConcurrentHashMap<>();

    public MatchWebSocketHandler(RoomService roomService, ObjectMapper objectMapper) {
        this.roomService = roomService;
        this.objectMapper = objectMapper;
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        if (message.getPayloadLength() > 16_384) {
            sendError(session, "MESSAGE_TOO_LARGE", "Message exceeds 16KB limit.");
            return;
        }
        try {
            WsMessage msg = objectMapper.readValue(message.getPayload(), WsMessage.class);
            if (msg == null || msg.type() == null) {
                sendError(session, "INVALID_MESSAGE", "Message type is required.");
                return;
            }
            Map<String, Object> payload = msg.payload() != null ? msg.payload() : Map.of();

            switch (msg.type()) {
                case "JOIN_ROOM", "REQUEST_RECONNECT" -> handleJoin(session, payload);
                case "PLAYER_READY" -> handleReady(session, payload);
                case "START_MATCH" -> handleStart(session);
                case "SELECT_AND_PLACE", "PLACE_ALIEN" -> handlePick(session, payload);
                case "LOCK_LINEUP" -> handleLock(session);
                case "REQUEST_REMATCH" -> handleRematch(session);
                case "PING" -> sendToSession(session, WsMessage.of("PONG", null, Map.of()));
                default -> sendError(session, "UNKNOWN_TYPE", "Unsupported message type: " + msg.type());
            }
        } catch (ApiException ex) {
            sendError(session, ex.getCode(), ex.getMessage());
        } catch (Exception ex) {
            sendError(session, "BAD_REQUEST", "Invalid message format.");
        }
    }

    private void handleJoin(WebSocketSession session, Map<String, Object> payload) {
        String roomCode = str(payload.get("roomCode"));
        String playerToken = str(payload.get("playerToken"));
        Room room = roomService.getRoomOrThrow(roomCode);
        Room.PlayerSlot slot = roomService.authenticate(room, playerToken);
        slot.connected = true;

        sessionsById.put(session.getId(), session);
        bindingsBySessionId.put(session.getId(), new SessionBinding(room.roomCode, slot.playerId, playerToken));

        broadcastRoomState(room, "ROOM_UPDATED");
    }

    private void handleReady(WebSocketSession session, Map<String, Object> payload) {
        SessionBinding b = requireBinding(session);
        boolean ready = Boolean.TRUE.equals(payload.get("ready"));
        Room room = roomService.setReady(b.roomCode(), b.playerToken(), ready);
        broadcastRoomState(room, "ROOM_UPDATED");
    }

    private void handleStart(WebSocketSession session) {
        SessionBinding b = requireBinding(session);
        Room room = roomService.startMatch(b.roomCode(), b.playerToken());
        broadcastRoomState(room, "MATCH_STARTED");
    }

    private void handlePick(WebSocketSession session, Map<String, Object> payload) {
        SessionBinding b = requireBinding(session);
        String alienId = str(payload.get("alienId"));
        String catStr = str(payload.get("category"));
        Category category;
        try {
            category = Category.valueOf(catStr);
        } catch (Exception e) {
            throw new ApiException(org.springframework.http.HttpStatus.BAD_REQUEST, "INVALID_CATEGORY", "Invalid category: " + catStr);
        }
        roomService.selectAndPlace(b.roomCode(), b.playerToken(), alienId, category);
        Room room = roomService.getRoomOrThrow(b.roomCode());
        broadcastRoomState(room, "DRAFT_TURN_UPDATED");
    }

    private void handleLock(WebSocketSession session) {
        SessionBinding b = requireBinding(session);
        boolean bothLocked = roomService.lockLineup(b.roomCode(), b.playerToken());
        Room room = roomService.getRoomOrThrow(b.roomCode());
        broadcastRoomState(room, bothLocked ? "BATTLE_STARTED" : "LINEUP_LOCKED");
    }

    private void handleRematch(WebSocketSession session) {
        SessionBinding b = requireBinding(session);
        boolean restarted = roomService.requestRematch(b.roomCode(), b.playerToken());
        Room room = roomService.getRoomOrThrow(b.roomCode());
        broadcastRoomState(room, restarted ? "REMATCH_READY" : "ROOM_UPDATED");
    }

    @Scheduled(fixedDelay = 1000)
    public void processTurnTimeouts() {
        for (Room room : roomService.checkTurnTimeouts()) {
            broadcastRoomState(room, "DRAFT_TURN_UPDATED");
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        sessionsById.remove(session.getId());
        SessionBinding b = bindingsBySessionId.remove(session.getId());
        if (b != null) {
            try {
                Room room = roomService.getRoomOrThrow(b.roomCode());
                Room.PlayerSlot slot = room.findByToken(b.playerToken());
                if (slot != null) {
                    slot.connected = false;
                }
                broadcastRoomState(room, "PLAYER_DISCONNECTED");
            } catch (Exception ignored) {}
        }
    }

    private SessionBinding requireBinding(WebSocketSession session) {
        SessionBinding b = bindingsBySessionId.get(session.getId());
        if (b == null) {
            throw new ApiException(org.springframework.http.HttpStatus.UNAUTHORIZED, "NOT_JOINED", "Must send JOIN_ROOM first.");
        }
        return b;
    }

    private void broadcastRoomState(Room room, String eventType) {
        for (Map.Entry<String, SessionBinding> entry : bindingsBySessionId.entrySet()) {
            SessionBinding binding = entry.getValue();
            if (!room.roomCode.equals(binding.roomCode())) continue;
            WebSocketSession s = sessionsById.get(entry.getKey());
            if (s != null && s.isOpen()) {
                Map<String, Object> view = roomService.buildPublicView(room, binding.playerId());
                sendToSession(s, WsMessage.of(eventType, room.matchId, view));
            }
        }
    }

    private void sendError(WebSocketSession session, String code, String message) {
        sendToSession(session, WsMessage.of("ERROR", null, Map.of("code", code, "message", message)));
    }

    private void sendToSession(WebSocketSession session, WsMessage msg) {
        if (!session.isOpen()) return;
        try {
            synchronized (session) {
                session.sendMessage(new TextMessage(objectMapper.writeValueAsString(msg)));
            }
        } catch (IOException ignored) {}
    }

    private String str(Object o) {
        return o == null ? "" : String.valueOf(o).trim();
    }
}
