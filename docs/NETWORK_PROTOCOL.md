# Network Protocol

## REST Endpoints
- `GET /api/health` — Server health check
- `GET /api/aliens` — Public active alien catalogue (stats, rarity, descriptions, asset metadata)
- `POST /api/rooms` — Create a new 2-player room (returns `roomCode`, `playerToken`, `invitePath`)
- `POST /api/rooms/{roomCode}/join` — Join an existing room (returns `playerToken`)
- `GET /api/history` — Recent completed matches

## WebSocket Endpoint (`/ws/match`)
Structured JSON envelope:
```json
{
  "type": "SELECT_AND_PLACE",
  "matchId": "...",
  "eventId": "uuid",
  "timestamp": 1734170000000,
  "payload": {}
}
```

### Client -> Server
- `JOIN_ROOM`, `PLAYER_READY`, `START_MATCH`, `SELECT_ALIEN` / `PLACE_ALIEN`, `LOCK_LINEUP`, `REQUEST_RECONNECT`, `REQUEST_REMATCH`, `LEAVE_ROOM`

### Server -> Client
- `ROOM_UPDATED`, `MATCH_STARTED`, `DRAFT_TURN_UPDATED`, `ALIEN_SELECTED`, `PLACEMENT_CONFIRMED`, `LINEUP_LOCKED`, `BATTLE_STARTED`, `CATEGORY_RESULT`, `FINAL_RESULT`, `PLAYER_DISCONNECTED`, `PLAYER_RECONNECTED`, `ERROR`

> **Security:** Server never sends opponent category assignments before `LINEUP_LOCKED` -> `BATTLE_STARTED`.
