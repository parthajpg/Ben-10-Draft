import Phaser from "phaser";
import { sound } from "../audio/SoundManager";
import { COLORS } from "../theme";
import { VfxEngine } from "./VfxEngine";

export class BackgroundFx {
  public static attach(scene: Phaser.Scene, accentColor: number = COLORS.OMNITRIX_GREEN): void {
    VfxEngine.ensureTextures(scene);

    // Atmospheric cosmic nebula layer (rendered in Blender)
    if (scene.textures.exists("bg_cosmic_nebula")) {
      const nebula = scene.add.image(640, 360, "bg_cosmic_nebula");
      nebula.setDisplaySize(1280, 720);
      nebula.setAlpha(0.32);
      nebula.setDepth(-25);
    }

    // Subtle sci-fi tech grid
    const grid = scene.add.graphics();
    grid.lineStyle(1, COLORS.METALLIC_SHADOW, 0.24);
    for (let x = 0; x <= 1280; x += 64) grid.lineBetween(x, 0, x, 720);
    for (let y = 0; y <= 720; y += 64) grid.lineBetween(0, y, 1280, y);
    grid.setDepth(-20);

    // Vignette framing bars
    const topBar = scene.add.rectangle(640, 2, 1280, 4, accentColor, 0.55);
    topBar.setDepth(-19);

    if (sound.reducedMotion) return;

    // Gentle scanning line
    const scan = scene.add.rectangle(640, -10, 1280, 2, accentColor, 0.16);
    scan.setDepth(-18);
    scene.tweens.add({
      targets: scan,
      y: 730,
      duration: 6500,
      repeat: -1,
      ease: "Linear",
    });

    // Low-cost ambient floating motes
    const emitter = scene.add.particles(0, 0, "vfx_spark_dot", {
      x: { min: 40, max: 1240 },
      y: { min: 680, max: 730 },
      speedY: { min: -28, max: -14 },
      speedX: { min: -8, max: 8 },
      scale: { start: 0.22, end: 0 },
      alpha: { start: 0.35, end: 0 },
      lifespan: { min: 4500, max: 7500 },
      frequency: 360,
      tint: accentColor,
      blendMode: Phaser.BlendModes.ADD,
    });
    emitter.setDepth(-17);

    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (emitter.scene) emitter.destroy();
    });
  }
}
