import Phaser from "phaser";
import { COLORS, HEX } from "../theme";
import { sound } from "../audio/SoundManager";

export function makeButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
  onClick: () => void,
  primary = false
): Phaser.GameObjects.Container {
  const container = scene.add.container(x, y);
  const bg = scene.add.rectangle(
    0,
    0,
    width,
    height,
    primary ? COLORS.DEEP_ALIEN_GREEN : COLORS.PANEL_BG,
    1
  );
  bg.setStrokeStyle(2, primary ? COLORS.OMNITRIX_GREEN : COLORS.METALLIC_SHADOW, 1);

  const text = scene.add
    .text(0, 0, label, {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "17px",
      fontStyle: "bold",
      color: primary ? HEX.ENERGY_GLOW : HEX.PLATINUM_WHITE,
    })
    .setOrigin(0.5);

  container.add([bg, text]);
  container.setSize(width, height);
  container.setInteractive({ useHandCursor: true });

  container.on("pointerover", () => {
    bg.setStrokeStyle(2, COLORS.ENERGY_GLOW, 1);
    if (!sound.reducedMotion) {
      scene.tweens.add({ targets: container, scaleX: 1.03, scaleY: 1.03, duration: 90 });
    }
  });
  container.on("pointerout", () => {
    bg.setStrokeStyle(2, primary ? COLORS.OMNITRIX_GREEN : COLORS.METALLIC_SHADOW, 1);
    if (!sound.reducedMotion) {
      scene.tweens.add({ targets: container, scaleX: 1, scaleY: 1, duration: 90 });
    }
  });
  container.on("pointerdown", () => {
    sound.unlock();
    sound.playClick();
    onClick();
  });

  return container;
}

export function drawOmnitrixDial(
  scene: Phaser.Scene,
  x: number,
  y: number,
  radius: number
): Phaser.GameObjects.Container {
  const dial = scene.add.container(x, y);

  const outer = scene.add.circle(0, 0, radius, COLORS.ALIEN_BLACK, 1);
  outer.setStrokeStyle(6, COLORS.METALLIC_SHADOW, 1);

  const ring = scene.add.circle(0, 0, radius * 0.84, 0x000000, 0);
  ring.setStrokeStyle(4, COLORS.OMNITRIX_GREEN, 1);

  const hourglass = scene.add.graphics();
  hourglass.fillStyle(COLORS.OMNITRIX_GREEN, 1);
  const r = radius * 0.62;
  hourglass.fillTriangle(-r * 0.75, -r * 0.85, r * 0.75, -r * 0.85, 0, 0);
  hourglass.fillTriangle(-r * 0.75, r * 0.85, r * 0.75, r * 0.85, 0, 0);

  dial.add([outer, ring, hourglass]);

  if (!sound.reducedMotion) {
    scene.tweens.add({
      targets: dial,
      angle: 360,
      duration: 18000,
      repeat: -1,
      ease: "Linear",
    });
  }
  return dial;
}
