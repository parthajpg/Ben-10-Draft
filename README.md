# Ben 10 — Alien Draft Battle

A browser-based 2-player real-time character category-drafting battle game inspired by the Ben 10 universe.

## Architecture
- **Game Client:** Phaser 3 + TypeScript + Vite (`client/`)
- **Authoritative Backend:** Java 25 + Spring Boot + WebSocket + PostgreSQL + Flyway (`backend/`)
- **Documentation:** See `docs/` (`ARCHITECTURE.md`, `GAME_RULES.md`, `NETWORK_PROTOCOL.md`, `DATABASE_SCHEMA.md`, `PROGRESS.md`)

## Quick Start

### Backend
1. Ensure PostgreSQL 18 is running with database `ben10_draft` (or configure `DB_URL`, `DB_USER`, `DB_PASS`).
2. Run:
   ```bash
   cd backend
   mvn spring-boot:run
   ```

### Client
```bash
cd client
npm install
npm run dev
```
