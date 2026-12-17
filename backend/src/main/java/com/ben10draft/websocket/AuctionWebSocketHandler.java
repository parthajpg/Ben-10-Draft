package com.ben10draft.websocket;

import com.ben10draft.auction.AuctionRoom;
import com.ben10draft.auction.AuctionService;
import com.ben10draft.auction.AuctionSlot;
import com.ben10draft.common.ApiException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.*;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class AuctionWebSocketHandler extends TextWebSocketHandler {

    private static final Logger log = LoggerFactory.getLogger(AuctionWebSocketHandler.class);

    private record Binding(String roomCode, String playerId, String playerToken) {}

    private final AuctionService auctionService;
    private final ObjectMapper mapper;
    private final Map<String, WebSocketSession> sessions = new ConcurrentHashMap<>();
    private final Map<String, Binding> bindings = new ConcurrentHashMap<>();

    public AuctionWebSocketHandler(AuctionService auctionService, ObjectMapper mapper) {
        this.auctionService = auctionService;
        this.mapper = mapper;
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        if (message.getPayloadLength() > 16_384) {
            sendError(session, "MESSAGE_TOO_LARGE", "Message exceeds 16KB limit.");
            return;
        }
        try {
            WsMessage msg = mapper.readValue(message.getPayload(), WsMessage.class);
            if (msg == null || msg.type() == null) {
                sendError(session, "INVALID_MESSAGE", "Message type required.");
                return;
            }
            Map<String, Object> payload = msg.payload() != null ? msg.payload() : Map.of();

            switch (msg.type()) {
                case "JOIN_AUCTION", "REQUEST_RECONNECT" -> handleJoin(session, payload);
                case "PLAYER_READY" -> handleReady(session, payload);
                case "START_AUCTION" -> handleStart(session);
                case "PLACE_BID" -> handleBid(session, payload);
                case "PASS_ROUND" -> handlePass(session);
                case "PLACE_SLOT" -> handlePlaceSlot(session, payload);
                case "LOCK_LINEUP" -> handleLock(session);
                case "PING" -> sendToSession(session, WsMessage.of("PONG", null, Map.of()));
                default -> sendError(session, "UNKNOWN_TYPE", "Unsupported auction message: " + msg.type());
            }
        } catch (ApiException ex) {
            sendError(session, ex.getCode(), ex.getMessage());
        } catch (Exception ex) {
            sendError(session, "BAD_REQUEST", "Invalid auction message.");
        }
    }

    private void handleJoin(WebSocketSession session, Map<String, Object> payload) {
        String code = str(payload.get("roomCode"));
        String token = str(payload.get("playerToken"));
        AuctionRoom room = auctionService.getRoomOrThrow(code);
        AuctionRoom.PlayerSlot slot = auctionService.authenticate(room, token);
        slot.connected = true;
        sessions.put(session.getId(), session);
        bindings.put(session.getId(), new Binding(room.roomCode, slot.playerId, token));
        broadcast(room, "AUCTION_ROOM_UPDATED");
    }

    private void handleReady(WebSocketSession session, Map<String, Object> payload) {
        Binding b = requireBinding(session);
        boolean ready = Boolean.TRUE.equals(payload.get("ready"));
        AuctionRoom room = auctionService.setReady(b.roomCode(), b.playerToken(), ready);
        broadcast(room, "AUCTION_ROOM_UPDATED");
    }

    private void handleStart(WebSocketSession session) {
        Binding b = requireBinding(session);
        AuctionRoom room = auctionService.startAuction(b.roomCode(), b.playerToken());
        broadcast(room, "AUCTION_STARTED");
    }

    private void handleBid(WebSocketSession session, Map<String, Object> payload) {
        Binding b = requireBinding(session);
        int amount = ((Number) payload.getOrDefault("amount", 0)).intValue();
        var outcome = auctionService.placeBid(b.roomCode(), b.playerToken(), amount);
        broadcast(outcome.room(), "BID_UPDATED");
        if (outcome.outbidPlayerId() != null) {
            sendToPlayer(outcome.room(), outcome.outbidPlayerId(), "PLAYER_OUTBID", Map.of("newHighestBid", amount));
        }
    }

    private void handlePass(WebSocketSession session) {
        Binding b = requireBinding(session);
        AuctionRoom room = auctionService.passRound(b.roomCode(), b.playerToken());
        broadcast(room, "AUCTION_ROOM_UPDATED");
    }

    private void handlePlaceSlot(WebSocketSession session, Map<String, Object> payload) {
        Binding b = requireBinding(session);
        String slotStr = str(payload.get("slot"));
        String alienId = str(payload.get("alienId"));
        AuctionSlot slot;
        try {
            slot = AuctionSlot.valueOf(slotStr);
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SLOT", "Invalid slot: " + slotStr);
        }
        AuctionRoom room = auctionService.placeAlien(b.roomCode(), b.playerToken(), slot, alienId);
        broadcast(room, "LINEUP_UPDATED");
    }

    private void handleLock(WebSocketSession session) {
        Binding b = requireBinding(session);
        boolean startJudging = auctionService.lockLineup(b.roomCode(), b.playerToken());
        AuctionRoom room = auctionService.getRoomOrThrow(b.roomCode());
        broadcast(room, startJudging ? "BATTLE_JUDGING_STARTED" : "LINEUP_LOCKED");
        if (startJudging) {
            CompletableFuture.runAsync(() -> {
                AuctionRoom done = auctionService.evaluateAllMatchups(b.roomCode());
                broadcast(done, "AUCTION_RESULTS_READY");
            }).exceptionally(ex -> {
                log.error("Failed to evaluate auction matchups for room {}", b.roomCode(), ex);
                return null;
            });
        }
    }

    @Scheduled(fixedDelay = 1000)
    public void tickAuctionTimers() {
        for (AuctionRoom room : auctionService.checkExpiredRounds()) {
            broadcast(room, "AUCTION_ROUND_CLOSED");
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        sessions.remove(session.getId());
        Binding b = bindings.remove(session.getId());
        if (b != null) {
            try {
                AuctionRoom room = auctionService.getRoomOrThrow(b.roomCode());
                AuctionRoom.PlayerSlot slot = room.findByToken(b.playerToken());
                if (slot != null) slot.connected = false;
                broadcast(room, "PLAYER_DISCONNECTED");
            } catch (Exception ignored) {}
        }
    }

    private Binding requireBinding(WebSocketSession session) {
        Binding b = bindings.get(session.getId());
        if (b == null) throw new ApiException(HttpStatus.UNAUTHORIZED, "NOT_JOINED", "Must send JOIN_AUCTION first.");
        return b;
    }

    private void broadcast(AuctionRoom room, String type) {
        for (var entry : bindings.entrySet()) {
            Binding b = entry.getValue();
            if (!room.roomCode.equals(b.roomCode())) continue;
            WebSocketSession s = sessions.get(entry.getKey());
            if (s != null && s.isOpen()) {
                sendToSession(s, WsMessage.of(type, room.matchId.toString(), auctionService.buildPublicView(room, b.playerId())));
            }
        }
    }

    private void sendToPlayer(AuctionRoom room, String playerId, String type, Map<String, Object> payload) {
        for (var entry : bindings.entrySet()) {
            Binding b = entry.getValue();
            if (room.roomCode.equals(b.roomCode()) && playerId.equals(b.playerId())) {
                WebSocketSession s = sessions.get(entry.getKey());
                if (s != null && s.isOpen()) sendToSession(s, WsMessage.of(type, room.matchId.toString(), payload));
            }
        }
    }

    private void sendError(WebSocketSession session, String code, String msg) {
        sendToSession(session, WsMessage.of("ERROR", null, Map.of("code", code, "message", msg)));
    }

    private void sendToSession(WebSocketSession session, WsMessage msg) {
        if (!session.isOpen()) return;
        try {
            synchronized (session) {
                session.sendMessage(new TextMessage(mapper.writeValueAsString(msg)));
            }
        } catch (IOException ignored) {}
    }

    private String str(Object o) {
        return o == null ? "" : String.valueOf(o).trim();
    }
}
