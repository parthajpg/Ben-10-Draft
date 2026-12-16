import Phaser from "phaser";
import { sound } from "../audio/SoundManager";
import { matchSocket } from "../net/MatchSocket";
import { COLORS, HEX } from "../theme";
import { BattleOutcome, CATEGORIES } from "../types";
import { makeButton } from "../ui/UiHelpers";
import { BackgroundFx } from "../vfx/BackgroundFx";
import { VfxEngine } from "../vfx/VfxEngine";

export class BattleRevealScene extends Phaser.Scene {
  private categoryTitle!: Phaser.GameObjects.Text;
  private scoreboardText!: Phaser.GameObjects.Text;
  private p1CardText!: Phaser.GameObjects.Text;
  private p2CardText!: Phaser.GameObjects.Text;
  private verdictText!: Phaser.GameObjects.Text;
  private p1Bar!: Phaser.GameObjects.Rectangle;
  private p2Bar!: Phaser.GameObjects.Rectangle;
  private p1Img!: Phaser.GameObjects.Image;
  private p2Img!: Phaser.GameObjects.Image;

  private stepIndex = 0;
  private p1Running = 0;
  private p2Running = 0;

  constructor() {
    super("BattleRevealScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.ALIEN_BLACK);
    BackgroundFx.attach(this, COLORS.OMNITRIX_GREEN);
    this.stepIndex = 0;
    this.p1Running = 0;
    this.p2Running = 0;

    const room = matchSocket.latestRoom;
    const outcome = room?.battleOutcome;
    if (!room || !outcome) {
      this.scene.start("MenuScene");
      return;
    }

    const p1Name = room.players[0]?.displayName ?? "Player 1";
    const p2Name = room.players[1]?.displayName ?? "Player 2";

    this.scoreboardText = this.add
      .text(640, 56, `${p1Name}  0.0  —  0.0  ${p2Name}`, {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "26px",
        fontStyle: "bold",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(0.5);

    this.categoryTitle = this.add
      .text(640, 128, "", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "34px",
        fontStyle: "bold",
        color: HEX.ENERGY_GLOW,
      })
      .setOrigin(0.5);

    this.add.rectangle(340, 340, 380, 240, COLORS.PANEL_BG).setStrokeStyle(3, COLORS.OMNITRIX_GREEN);
    this.add.rectangle(940, 340, 380, 240, COLORS.PANEL_BG).setStrokeStyle(3, COLORS.METALLIC_SHADOW);

    this.add
      .text(640, 330, "VS", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "44px",
        fontStyle: "bold",
        color: HEX.OMNITRIX_GREEN,
      })
      .setOrigin(0.5);

    this.p1Img = this.add.image(340, 290, "__DEFAULT").setVisible(false);
    this.p2Img = this.add.image(940, 290, "__DEFAULT").setVisible(false);

    this.p1CardText = this.add
      .text(340, 370, "", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "22px",
        fontStyle: "bold",
        align: "center",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(0.5);

    this.p2CardText = this.add
      .text(940, 370, "", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "22px",
        fontStyle: "bold",
        align: "center",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(0.5);

    this.p1Bar = this.add.rectangle(190, 430, 0, 20, COLORS.OMNITRIX_GREEN).setOrigin(0, 0.5);
    this.p2Bar = this.add.rectangle(790, 430, 0, 20, COLORS.ENERGY_GLOW).setOrigin(0, 0.5);

    this.verdictText = this.add
      .text(640, 520, "", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "24px",
        fontStyle: "bold",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(0.5);

    makeButton(this, 640, 630, 240, 42, "SKIP TO RESULTS", () => {
      this.scene.start("ResultsScene");
    });

    this.revealNext(outcome, p1Name, p2Name);
  }

  private revealNext(outcome: BattleOutcome, p1Name: string, p2Name: string): void {
    if (this.stepIndex >= outcome.categories.length) {
      this.time.delayedCall(900, () => this.scene.start("ResultsScene"));
      return;
    }

    const catOut = outcome.categories[this.stepIndex];
    const label = CATEGORIES.find((c) => c.key === catOut.category)?.label ?? catOut.category;
    sound.playReveal();

    this.categoryTitle.setText(`ROUND ${this.stepIndex + 1}/6: ${label.toUpperCase()}`);
    this.p1CardText.setText(`${catOut.p1AlienName} — Score: ${catOut.p1Score}`);
    this.p2CardText.setText(`${catOut.p2AlienName} — Score: ${catOut.p2Score}`);

    const k1 = `alien_${catOut.p1AlienId}`;
    if (this.textures.exists(k1)) {
      this.p1Img.setTexture(k1).setVisible(true);
      this.p1Img.setScale(Math.min(130 / this.p1Img.width, 115 / this.p1Img.height));
    } else {
      this.p1Img.setVisible(false);
    }
    const k2 = `alien_${catOut.p2AlienId}`;
    if (this.textures.exists(k2)) {
      this.p2Img.setTexture(k2).setVisible(true);
      this.p2Img.setScale(Math.min(130 / this.p2Img.width, 115 / this.p2Img.height));
    } else {
      this.p2Img.setVisible(false);
    }

    this.p1Bar.width = 0;
    this.p2Bar.width = 0;

    const dur = sound.reducedMotion ? 50 : 500;
    this.tweens.add({ targets: this.p1Bar, width: (catOut.p1Score / 100) * 300, duration: dur });
    this.tweens.add({ targets: this.p2Bar, width: (catOut.p2Score / 100) * 300, duration: dur });

    this.p1Running += catOut.p1Points;
    this.p2Running += catOut.p2Points;
    this.scoreboardText.setText(
      `${p1Name}  ${this.p1Running.toFixed(1)}  —  ${this.p2Running.toFixed(1)}  ${p2Name}`
    );

    if (catOut.tie) {
      this.verdictText.setColor(HEX.ENERGY_GLOW).setText("CATEGORY TIE (+0.5 EACH)");
      VfxEngine.emitShockwave(this, 640, 330, COLORS.ENERGY_GLOW, 150);
    } else if (catOut.p1Points > catOut.p2Points) {
      this.verdictText.setColor(HEX.OMNITRIX_GREEN).setText(`${p1Name} WINS ${label.toUpperCase()}!`);
      VfxEngine.emitProjectile(this, 340, 320, 940, 320, COLORS.OMNITRIX_GREEN, () => {
        VfxEngine.flashTarget(this, this.p2Img);
        VfxEngine.shakeCamera(this, 0.008, 160);
      });
    } else {
      this.verdictText.setColor(HEX.OMNITRIX_GREEN).setText(`${p2Name} WINS ${label.toUpperCase()}!`);
      VfxEngine.emitProjectile(this, 940, 320, 340, 320, COLORS.ENERGY_GLOW, () => {
        VfxEngine.flashTarget(this, this.p1Img);
        VfxEngine.shakeCamera(this, 0.008, 160);
      });
    }

    this.stepIndex++;
    this.time.delayedCall(sound.reducedMotion ? 600 : 1800, () => {
      this.revealNext(outcome, p1Name, p2Name);
    });
  }
}
