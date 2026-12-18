---
name: js-game-asset-export
description: >-
  Optimize and export Blender 3D models (.glb) or 2.5D/2D directional sprites
  (.png) for JavaScript web games (Three.js, Phaser, WebGL) via Blender MCP.
---

# JavaScript Web-Game Asset Export

Follow these rules whenever preparing and exporting Blender assets for a browser-based JavaScript game.

## 1. Origin, Scale & Transforms

Before exporting any mesh or character:

1. **Bottom-center origin `(0, 0, 0)`:** Place the object/armature origin at the exact bottom-center of the bounding box (at the character's feet / ground contact plane `Z = 0`, centered on `X = 0, Y = 0`).
2. **Apply transforms:** Apply Location (relative to feet at `(0, 0, 0)`), Rotation, and Scale (`bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)`) so scale is `(1, 1, 1)` and rotation is `(0, 0, 0)`.
3. **Coordinate convention:** Use real-world/game-friendly scale (e.g., ~`1.8–2.0` units tall for a humanoid) and `+Y` or `-Y` forward consistently across assets.

## 2. Web-Friendly Geometry & Materials

- **Triangle budget:** Target **under 8,000 triangles** per character (and lower for props). Use clean low/mid-poly topology, decimate or dissolve unnecessary loops, and avoid unapplied high-subdivision modifiers.
- **glTF-compatible materials:** Use `Principled BSDF` with simple base colors, roughness/metallic values, or baked image textures (`Image Texture` → `Principled BSDF`).
- **Avoid unsupported procedural trees:** Do not rely on complex procedural shader nodes (Noise/Musgrave/Voronoi/MixRGB chains) that do not survive glTF export; bake them to textures first if needed.

## 3. Exporting 3D Models (`.glb`)

- **Output directory:** Export `.glb` files directly into the project's `public/models/` (or `assets/models/` if the project uses `assets/`) directory. Create the folder if it does not exist.
- **Exclude scene helpers:** Exclude all cameras, lights, empty guides, and verification rigs from export (`use_selection=True` on only the game asset hierarchy, or `export_cameras=False`, `export_lights=False`).
- **glTF settings:**
  - Format: `GLB` (`export_format='GLB'`).
  - Embedded textures / materials included (`export_materials='EXPORT'`).
  - Enable Draco mesh compression (`export_draco_mesh_compression_enable=True`) when supported by the target JS loader, or clean standard GLB otherwise.
  - Enable `+Y Up` (`export_yup=True`, Blender's glTF default) for Three.js / WebGL compatibility.

## 4. Exporting 2.5D / 2D Sprites (`.png`)

When 2.5D or 2D sprites are requested instead of a 3D `.glb` mesh:

- **Output directory:** Render into `public/sprites/` (or `assets/sprites/` if appropriate).
- **Transparent background:** Set `scene.render.film_transparent = True`, `image_settings.file_format = 'PNG'`, and `image_settings.color_mode = 'RGBA'`.
- **Camera:** Render from the verified `3/4` camera (`Verify_3_4_Cam` from `3-4-view-framing`).
- **Directional rotations:** If 4-way (`0°, 90°, 180°, 270°`) or 8-way (`0°, 45°, ..., 315°`) rotations are requested, rotate the asset (or camera rig) around Z in exact increments and name files clearly (e.g. `<asset>_dir0.png` .. `<asset>_dir7.png` or `<asset>_n.png`, `<asset>_ne.png`, etc.).
