import Phaser from "phaser";
import { sound } from "../audio/SoundManager";
import { COLORS } from "../theme";

const SPARK_KEY = "vfx_spark_dot";

export class VfxEngine {
  public static ensureTextures(scene: Phaser.Scene): void {
    if (scene.textures.exists(SPARK_KEY)) return;
    const g = scene.add.graphics();
    g.fillStyle(0xffffff, 1);
    g.fillCircle(8, 8, 8);
    g.fillStyle(0xffffff, 0.4);
    g.fillCircle(8, 8, 12);
    g.generateTexture(SPARK_KEY, 16, 16);
    g.destroy();
  }

  public static emitBurst(
    scene: Phaser.Scene,
    x: number,
    y: number,
    color: number,
    count = 14,
    speedMax = 180
  ): void {
    if (sound.reducedMotion) return;
    this.ensureTextures(scene);
    const emitter = scene.add.particles(x, y, SPARK_KEY, {
      speed: { min: 40, max: speedMax },
      angle: { min: 0, max: 360 },
      scale: { start: 0.55, end: 0 },
      alpha: { start: 0.95, end: 0 },
      lifespan: { min: 260, max: 520 },
      tint: color,
      blendMode: Phaser.BlendModes.ADD,
      emitting: false,
    });
    emitter.setDepth(50);
    emitter.explode(count);
    scene.time.delayedCall(600, () => {
      if (emitter.scene) emitter.destroy();
    });
  }

  public static emitShockwave(
    scene: Phaser.Scene,
    x: number,
    y: number,
    color: number = COLORS.OMNITRIX_GREEN,
    maxRadius = 140
  ): void {
    if (sound.reducedMotion) return;
    const ring = scene.add.circle(x, y, 16, color, 0);
    ring.setStrokeStyle(4, color, 0.95);
    ring.setDepth(45);
    scene.tweens.add({
      targets: ring,
      scaleX: maxRadius / 16,
      scaleY: maxRadius / 16,
      alpha: 0,
      duration: 420,
      ease: "Cubic.easeOut",
      onComplete: () => ring.destroy(),
    });
  }

  public static emitProjectile(
    scene: Phaser.Scene,
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    color: number,
    onImpact?: () => void
  ): void {
    if (sound.reducedMotion) {
      onImpact?.();
      return;
    }
    this.ensureTextures(scene);
    const bolt = scene.add.circle(fromX, fromY, 10, color, 1);
    bolt.setDepth(48);
    bolt.setStrokeStyle(3, 0xffffff, 0.9);
    scene.tweens.add({
      targets: bolt,
      x: toX,
      y: toY,
      duration: 240,
      ease: "Cubic.easeIn",
      onComplete: () => {
        bolt.destroy();
        this.emitBurst(scene, toX, toY, color, 20, 240);
        this.emitShockwave(scene, toX, toY, color, 110);
        onImpact?.();
      },
    });
  }

  public static shakeCamera(scene: Phaser.Scene, intensity = 0.008, durationMs = 180): void {
    if (sound.reducedMotion) return;
    scene.cameras.main.shake(durationMs, intensity);
  }

  public static flashTarget(scene: Phaser.Scene, target: Phaser.GameObjects.GameObject, color = 0xffffff): void {
    if (sound.reducedMotion) return;
    const rect = target as unknown as { setAlpha?: (a: number) => void };
    if (!rect.setAlpha) return;
    scene.tweens.add({
      targets: target,
      alpha: 0.35,
      duration: 75,
      yoyo: true,
      repeat: 1,
    });
    void color;
  }

  public static emitVictoryConfetti(scene: Phaser.Scene, x: number, y: number): void {
    if (sound.reducedMotion) return;
    this.ensureTextures(scene);
    const colors = [COLORS.OMNITRIX_GREEN, COLORS.ENERGY_GLOW, 0xf59e0b, 0x3b82f6, 0xe9efe3];
    colors.forEach((c, i) => {
      scene.time.delayedCall(i * 90, () => {
        if (!scene.sys.isActive()) return;
        this.emitBurst(scene, x + (i - 2) * 90, y, c, 18, 280);
      });
    });
  }
}
