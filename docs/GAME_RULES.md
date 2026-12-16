# Game Rules — Ben 10: Alien Draft Battle

## Match Structure
- **Players:** 2 per room.
- **Shared Pool:** 12 alien cards per match (configurable rarity distribution: 1 Mythic, 2 Legendary, 2 Epic, 3 Rare, 2 Uncommon, 2 Common).
- **Categories (6):** `IQ`, `STRENGTH`, `SPEED`, `DURABILITY`, `BATTLE_IQ`, `SPECIAL_ABILITY` (each scored 0–100; illustrative game-balance values).
- **Drafting:** Players alternate turns selecting 1 available alien from the shared pool and assigning it to 1 unfilled category slot (6 picks each, 12 total).
- **Hidden Placements:** Players see which aliens have been drafted and their own category assignments. Opponent category assignments remain hidden on the server until both players lock their lineups.
- **Turn Timer:** Configurable (default 30s). On timeout, the server auto-selects a legal alien + unfilled category.
- **Scoring:** Per category, higher score = `1.0` pt, tie = `0.5` pt each, lower = `0.0` pt. Highest total across 6 categories wins (equal totals = Draw). A Common alien can beat a Mythic alien in its specialized category.
