package com.ben10draft.websocket;

import java.util.Map;

public record WsMessage(
    String type,
    String matchId,
    String eventId,
    long timestamp,
    Map<String, Object> payload
) {
    public static WsMessage of(String type, String matchId, Map<String, Object> payload) {
        return new WsMessage(
            type,
            matchId,
            java.util.UUID.randomUUID().toString(),
            System.currentTimeMillis(),
            payload != null ? payload : Map.of()
        );
    }
}
