package com.ben10draft;

import com.ben10draft.common.Category;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.socket.*;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.net.URI;
import java.util.*;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("dev")
class RoomAndWebSocketIntegrationTest {

    @LocalServerPort
    private int port;

    @Autowired
    private TestRestTemplate rest;

    @Autowired
    private ObjectMapper mapper;

    @Test
    void fullTwoPlayerMultiplayerMatchFlowOverWebSocket() throws Exception {
        // 1. Verify Flyway seeded >= 15 aliens
        ResponseEntity<JsonNode> aliensRes = rest.getForEntity("/api/aliens", JsonNode.class);
        assertEquals(HttpStatus.OK, aliensRes.getStatusCode());
        assertTrue(aliensRes.getBody().size() >= 15);

        // 2. Create room & join (explicitly 2-player room to verify full-room rejection)
        ResponseEntity<Map> createRes = rest.postForEntity("/api/rooms", Map.of("displayName", "Ben", "maxPlayers", 2), Map.class);
        assertEquals(HttpStatus.OK, createRes.getStatusCode());
        String roomCode = (String) createRes.getBody().get("roomCode");
        String p1Id = (String) createRes.getBody().get("playerId");
        String p1Token = (String) createRes.getBody().get("playerToken");

        ResponseEntity<Map> joinRes = rest.postForEntity("/api/rooms/" + roomCode + "/join", Map.of("displayName", "Kevin"), Map.class);
        assertEquals(HttpStatus.OK, joinRes.getStatusCode());
        String p2Id = (String) joinRes.getBody().get("playerId");
        String p2Token = (String) joinRes.getBody().get("playerToken");

        // 3rd player rejected
        ResponseEntity<Map> fullRes = rest.postForEntity("/api/rooms/" + roomCode + "/join", Map.of("displayName", "Gwen"), Map.class);
        assertEquals(HttpStatus.CONFLICT, fullRes.getStatusCode());

        // 3. Connect two WebSocket clients
        BlockingQueue<JsonNode> p1Queue = new LinkedBlockingQueue<>();
        BlockingQueue<JsonNode> p2Queue = new LinkedBlockingQueue<>();
        jakarta.websocket.WebSocketContainer wsContainer = jakarta.websocket.ContainerProvider.getWebSocketContainer();
        wsContainer.setDefaultMaxTextMessageBufferSize(65536);
        StandardWebSocketClient client = new StandardWebSocketClient(wsContainer);
        URI wsUri = URI.create("ws://localhost:" + port + "/ws/match");

        WebSocketSession s1 = client.execute(new QueueHandler(p1Queue, mapper), new WebSocketHttpHeaders(), wsUri).get(5, TimeUnit.SECONDS);
        WebSocketSession s2 = client.execute(new QueueHandler(p2Queue, mapper), new WebSocketHttpHeaders(), wsUri).get(5, TimeUnit.SECONDS);

        send(s1, "JOIN_ROOM", Map.of("roomCode", roomCode, "playerToken", p1Token));
        send(s2, "JOIN_ROOM", Map.of("roomCode", roomCode, "playerToken", p2Token));
        assertNotNull(p1Queue.poll(5, TimeUnit.SECONDS));
        assertNotNull(p2Queue.poll(5, TimeUnit.SECONDS));
        p1Queue.clear();
        p2Queue.clear();

        // 4. Ready & start
        send(s1, "PLAYER_READY", Map.of("ready", true));
        send(s2, "PLAYER_READY", Map.of("ready", true));
        drain(p1Queue, 2);
        drain(p2Queue, 2);

        send(s1, "START_MATCH", Map.of());
        JsonNode p1Start = pollUntilType(p1Queue, "MATCH_STARTED");
        JsonNode p2Start = pollUntilType(p2Queue, "MATCH_STARTED");
        assertEquals("MATCH_STARTED", p1Start.get("type").asText());
        assertEquals("DRAFTING", p1Start.get("payload").get("state").asText());

        JsonNode pool = p1Start.get("payload").get("draft").get("pool");
        assertEquals(12, pool.size());

        // 5. Draft all 12 aliens alternating turns & verify hidden opponent placements
        Category[] cats = Category.values();
        for (int i = 0; i < 6; i++) {
            send(s1, "SELECT_AND_PLACE", Map.of(
                "alienId", pool.get(i * 2).get("id").asText(),
                "category", cats[i].name()
            ));
            JsonNode msgForP2 = p2Queue.poll(5, TimeUnit.SECONDS);
            assertNotNull(msgForP2);
            assertFalse(msgForP2.get("payload").get("draft").has("opponentPlacements"),
                "Opponent placements must stay hidden during DRAFTING");
            p1Queue.poll(5, TimeUnit.SECONDS);

            send(s2, "SELECT_AND_PLACE", Map.of(
                "alienId", pool.get(i * 2 + 1).get("id").asText(),
                "category", cats[i].name()
            ));
            JsonNode msgForP1 = p1Queue.poll(5, TimeUnit.SECONDS);
            assertNotNull(msgForP1);
            assertFalse(msgForP1.get("payload").get("draft").has("opponentPlacements"),
                "Opponent placements must stay hidden during DRAFTING");
            p2Queue.poll(5, TimeUnit.SECONDS);
        }

        // 6. Lock lineups (Player 2 locks first, then Player 1/host locks)
        send(s2, "LOCK_LINEUP", Map.of());
        assertEquals("LINEUP_LOCKED", p1Queue.poll(5, TimeUnit.SECONDS).get("type").asText());
        p2Queue.poll(5, TimeUnit.SECONDS);

        send(s1, "LOCK_LINEUP", Map.of());
        JsonNode battleP1 = p1Queue.poll(5, TimeUnit.SECONDS);
        JsonNode battleP2 = p2Queue.poll(5, TimeUnit.SECONDS);
        assertEquals("BATTLE_STARTED", battleP1.get("type").asText());
        assertEquals("COMPLETED", battleP1.get("payload").get("state").asText());
        assertTrue(battleP1.get("payload").get("draft").has("opponentPlacements"));
        assertEquals(6, battleP1.get("payload").get("battleOutcome").get("categories").size());
        assertNotNull(battleP2);

        s1.close();
        s2.close();
    }

    private void send(WebSocketSession session, String type, Map<String, Object> payload) throws Exception {
        String json = mapper.writeValueAsString(Map.of(
            "type", type,
            "eventId", UUID.randomUUID().toString(),
            "timestamp", System.currentTimeMillis(),
            "payload", payload
        ));
        session.sendMessage(new TextMessage(json));
    }

    private JsonNode pollUntilType(BlockingQueue<JsonNode> q, String expectedType) throws InterruptedException {
        long deadline = System.currentTimeMillis() + 5000;
        while (System.currentTimeMillis() < deadline) {
            JsonNode msg = q.poll(500, TimeUnit.MILLISECONDS);
            if (msg != null && expectedType.equals(msg.get("type").asText())) {
                return msg;
            }
        }
        fail("Timed out waiting for WS message type: " + expectedType);
        return null;
    }

    private void drain(BlockingQueue<JsonNode> q, int count) throws InterruptedException {
        for (int i = 0; i < count; i++) {
            q.poll(5, TimeUnit.SECONDS);
        }
    }

    private static class QueueHandler extends TextWebSocketHandler {
        private final BlockingQueue<JsonNode> queue;
        private final ObjectMapper mapper;

        QueueHandler(BlockingQueue<JsonNode> queue, ObjectMapper mapper) {
            this.queue = queue;
            this.mapper = mapper;
        }

        @Override
        protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
            queue.offer(mapper.readTree(message.getPayload()));
        }
    }
}
