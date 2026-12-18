---
name: full-game-pipeline
description: >-
  End-to-end 3D web game pipeline using Blender MCP + Three.js: organic hero
  generation, humanoid rigging & NLA animations, free procedural Blender
  environment/prop modeling, and third-person Three.js gameplay.
---

# Full 3D Game Pipeline (Blender MCP + Three.js)

## Credit-Saving Rule (STRICT)
- **Use AI 3D generation (`generate_3d` / Hyper3D Rodin) ONLY for organic main characters** (e.g., Ben Tennyson, hero/villain humanoids) where organic silhouette quality matters most.
- **Build ALL environment props, terrain, rocks, energy orbs, gates, and mechanical/robot drones using free Blender Python (`bmesh` / `bpy`) geometry** so we spend **zero** AI generation credits on non-organic assets.
- Never trigger paid generation without user approval or when credits are unavailable; if AI 3D generation is unavailable/unauthenticated, report the block clearly or ask before falling back.

## 1. Main Character Generation & Rigging (`public/models/<hero>.glb`)
1. Generate the stylized organic character in an **A-pose** (clear limb separation) using `generate_3d` (Hyper3D Rodin) when enabled & connected.
2. Auto-rig with a clean humanoid `Armature` (`< 60` bones, `ARMATURE_AUTO` or clean bone vertex weights).
3. Create keyframed **NLA animation tracks** (`Idle`, `Run`, `Jump`, `TransformSlam` or character-specific action).
4. Decimate under `8,000` triangles, set origin to bottom-center `(0, 0, 0)` at the feet, apply rotation & scale, visually verify from `Verify_3_4_Cam` (per `3-4-view-framing`), and export as `.glb` (per `js-game-asset-export`).

## 2. Free Environment & Enemy Props (`public/models/`)
- Model low-poly rocks, orbs, drones, gates, and terrain in Blender Python (`0` credits), apply transforms, set clean origins, and export each as `.glb` (excluding cameras and lights).

## 3. Three.js Third-Person Game Integration
- Load `.glb` assets with `GLTFLoader` and `THREE.AnimationMixer`.
- Use an over-the-shoulder **spring-arm camera** (Pointer Lock mouse orbit + camera-wall collision raycast).
- Wire WASD movement, Shift sprint, Space jump, and signature ability (`E` activation + VFX).
- Build a clean Story Mode HUD (dialogue subtitles, objective tracker, health bar, energy meter).

## 4. Live Browser Verification
- Start the Vite dev server and verify rendering, character animations, camera, and HUD in a real browser.
