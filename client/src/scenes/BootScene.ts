import Phaser from "phaser";
import { api } from "../net/ApiClient";
import { COLORS, HEX } from "../theme";

export class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.ALIEN_BLACK);
    const status = this.add
      .text(640, 360, "INITIALIZING OMNITRIX CORE...", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "22px",
        fontStyle: "bold",
        color: HEX.OMNITRIX_GREEN,
      })
      .setOrigin(0.5);

    // Preload original Blender-rendered VFX & background assets
    this.load.image("vfx_omnitrix_ring", "/assets/effects/omnitrix-ring.png");
    this.load.image("vfx_mythic_crest", "/assets/effects/mythic-crest.png");
    this.load.image("bg_cosmic_nebula", "/assets/backgrounds/cosmic-nebula.png");

    api
      .getAliens()
      .then((aliens) => {
        let queued = 0;
        for (const a of aliens) {
          if (a.assetStatus === "DOWNLOADED" && a.portraitPath) {
            this.load.image(`alien_${a.id}`, `/${a.portraitPath}`);
            queued++;
          }
        }
        status.setText(`LOADING ${queued} ALIEN ASSETS & VFX...`);
        this.load.once(Phaser.Loader.Events.COMPLETE, () => {
          this.scene.start("MenuScene");
        });
        this.load.start();
      })
      .catch(() => {
        this.load.once(Phaser.Loader.Events.COMPLETE, () => {
          this.scene.start("MenuScene");
        });
        this.load.start();
      });
  }
}
