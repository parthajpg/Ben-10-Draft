# Architecture — Ben 10: Alien Draft Battle

## Overview
Modular monolith backend in Java 25 + Spring Boot acting as the sole authority for match state, draft turns, hidden opponent placements, category comparisons, and match results. Browser client built with Phaser 3 + TypeScript + Vite communicating over REST and WebSocket.

```text
Browser Client (Phaser 3 + TypeScript + Vite)
   ├── REST (/api/**)  ──> Health, Alien Catalogue, Room Create, Match History
   └── WebSocket (/ws/match) ──> Join, Ready, Draft Pick/Place, Lock, Reveal, Rematch
           │
           v
Java 25 Spring Boot Modular Monolith
   ├── config / security / websocket
   ├── player / room / alien / draft / battle / history
   └── PostgreSQL 18 + Flyway Migrations
```

## Authoritative Match State Machine
`WAITING_FOR_PLAYERS` -> `READY_CHECK` -> `DRAFTING` -> `LINEUP_LOCKED` -> `BATTLE_REVEAL` -> `COMPLETED` (or `CANCELLED` on abort/timeout).

## In-Memory Active State & Scaling Note
Active room/draft state is held in memory (`ConcurrentHashMap`) for low-latency turn orchestration and hidden-placement filtering, while completed matches, rooms, players, and the alien catalogue are persisted in PostgreSQL. Horizontal scaling will require moving active match state to Redis or sticky-session routing.
