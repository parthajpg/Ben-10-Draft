# Design System — Ben 10: Alien Draft Battle

## 1. Visual Identity
**Theme:** Premium Cinematic Collectible Game + Futuristic Omnitrix Technology.
- **Primary Energy:** Omnitrix Green (`#9BCB36`) & Energy Glow (`#C7FF52`)
- **Surfaces:** Alien Black (`#111511`), Deep Slate (`#161D16`), Metallic Shadow (`#303A2C`)
- **Typography:** Display (`Orbitron` / `Segoe UI` fallback bold uppercase), Body (`Rajdhani` / `Segoe UI` clean tabular numerals for stats)

## 2. Rarity Visual Matrix
| Rarity | Core Palette | Background Treatment | Frame & Lighting | Reveal Signature |
| :--- | :--- | :--- | :--- | :--- |
| **COMMON** | Graphite `#6E786E` / Silver `#CBD5C9` | Brushed metallic plate | Minimal chamfered steel border | Clean fade-in (320ms) |
| **UNCOMMON** | Emerald `#4FB848` / `#9BCB36` | Subtle Omnitrix circuit grid | Emerald bevel + soft green glow | Green energy scan (380ms) |
| **RARE** | Electric Blue `#3B82F6` / `#60A5FA` | Holographic diagonal sheen | Dual cyan-blue rim + specular sweep | Blue holographic materialization (440ms) |
| **EPIC** | Deep Purple `#7E22CE` / `#C084FC` | Cosmic violet nebula gradient | Pulsating plasma aura + motes | Purple energy burst (520ms) |
| **LEGENDARY** | Gold `#F59E0B` / Amber `#FCD34D` | Metallic gold foil + light rays | Double-bevel gold frame + particles | Golden energy explosion + chime (650ms) |
| **MYTHIC** | Cosmic Black `#090B0E` + Violet `#7C3AED` + Omnitrix `#C7FF52` | Deep nebula + rotating celestial rings | Multi-layered Mythic crest + energy aura | Cinematic cosmic darken + shockwave + chime (750ms) |

## 3. Card Composition & Hierarchy (Reference Standard: Alien X)
1. **Top Header:** Rarity emblem + Tier badge (left), Universe tag (right).
2. **Center Stage:** Large integrated character artwork framed over rarity-specific nebula/energy backdrop (never a flat white box).
3. **Nameplate:** Sharp uppercase title (`ALIEN X`) with metallic divider.
4. **Stat Strip:** High-contrast `IQ`, `STR`, `SPD`, `DUR`, `BIQ`, `SPC` pills with tabular numbers.

## 4. Spacing, Timing & Performance Rules
- **Hover:** `110ms` `Cubic.easeOut` lift (`1.03x–1.08x`), subtle tilt, dynamic shadow offset.
- **Click:** `60ms` compression (`0.94x`) + bounce + burst.
- **Reduced Motion:** All continuous particle emitters, camera shakes, and shimmer loops respect `sound.reducedMotion`.
