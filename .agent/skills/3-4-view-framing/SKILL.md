---
name: 3-4-view-framing
description: >-
  Enforce 3/4-view camera framing, elevated-angle silhouette exaggeration, and
  visual render verification whenever creating or editing 3D models in Blender
  via Blender MCP.
---

# 3/4-View Framing & Visual Verification

Follow these rules whenever creating, modifying, or reviewing a 3D character, prop, or asset in Blender for a 3/4-view game.

## 1. Dedicated 3/4 Verification Camera

Set up (or reuse) a dedicated camera named `Verify_3_4_Cam` positioned at a classic 3/4 gameplay angle:

- **Yaw (Z-rotation):** `45°` (`math.radians(45)` around Z, or positioned diagonally in `+X, -Y` looking toward the origin).
- **Elevation Pitch:** `~30°–35°` above the horizontal plane (i.e., `X`-rotation `~55°–60°` when pointing down at the origin, or tracked with a `TRACK_TO` constraint to the asset's center mass).
- **Framing:** Frame the entire character/asset with clean padding (~10–15% margin on all sides) so nothing is cropped.
- **Focal Length:** Use `50mm`–`70mm` (or `35mm` orthographic-like feel) to avoid harsh wide-angle distortion.
- **Cleanup:** Keep `Verify_3_4_Cam` in a helper collection or exclude cameras/lights during `.glb` export (see `js-game-asset-export`).

## 2. Silhouette & Proportion Rules for Elevated 3/4 Cameras

Because an elevated 3/4 camera foreshortens vertical height and looks down onto the character:

- **Exaggerate upper-body & silhouette readability:** Broaden shoulders, chest/torso mass, and head/helmet proportions slightly (`~10–15%` heroically proportioned) so the character reads clearly at gameplay scale.
- **Clear limb separation:** Avoid limbs or weapons clipping into the torso or merging into a muddled silhouette from the 45° diagonal angle.
- **Distinctive top/front landmarks:** Ensure headgear, shoulder pads, backpacks, emblems, or weapon silhouettes read crisply from above-front-diagonal.
- **Check ground contact:** Confirm feet/base sit cleanly on `Z = 0` without sinking below the floor or floating.

## 3. Mandatory Render & Visual Inspection Loop

After every major modeling or proportion step (blocking, detailing, materials/rigging):

1. Render a fast preview image from `Verify_3_4_Cam` (e.g., EEVEE / Cycles fast preview at `768x768` or `1024x1024`, saved to a temp/preview path).
2. Inspect the rendered image directly (via `read_file` on the PNG or Blender's `look` / viewport capture).
3. Fix any proportion issues, floating parts, Z-fighting, or mesh clipping before moving on or exporting.
