import Phaser from "phaser";
import { sound } from "../audio/SoundManager";
import { matchSocket } from "../net/MatchSocket";
import { COLORS, HEX } from "../theme";
import { BattleOutcome, CATEGORIES, RoomSnapshot } from "../types";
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
  private runningPoints: Record<string, number> = {};

  constructor() {
    super("BattleRevealScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.ALIEN_BLACK);
    BackgroundFx.attach(this, COLORS.OMNITRIX_GREEN);
    this.stepIndex = 0;
    this.runningPoints = {};

    const room = matchSocket.latestRoom;
    const outcome = room?.battleOutcome;
    if (!room || !outcome) {
      this.scene.start("MenuScene");
      return;
    }

    room.players.forEach((p) => {
      this.runningPoints[p.playerId] = 0;
    });

    const initialScoreboard = room.players.map((p) => `${p.displayName}: 0.0`).join("  |  ");

    this.scoreboardText = this.add
      .text(640, 56, initialScoreboard, {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: room.players.length > 3 ? "16px" : "24px",
        fontStyle: "bold",
        color: HEX.PLATINUM_WHITE,
        wordWrap: { width: 1200 },
        align: "center",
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

    this.revealNext(room, outcome);
  }

  private revealNext(room: RoomSnapshot, outcome: BattleOutcome): void {
    if (this.stepIndex >= outcome.categories.length) {
      this.time.delayedCall(900, () => this.scene.start("ResultsScene"));
      return;
    }

    const catOut = outcome.categories[this.stepIndex];
    const label = CATEGORIES.find((c) => c.key === catOut.category)?.label ?? catOut.category;
    sound.playReveal();

    const nameOf = (pid: string) => room.players.find((p) => p.playerId === pid)?.displayName ?? pid;
    const scores = catOut.participantScores && catOut.participantScores.length > 0
      ? [...catOut.participantScores].sort((a, b) => b.score - a.score)
      : [
          {
            playerId: room.players[0]?.playerId ?? "p1",
            alienId: catOut.p1AlienId,
            alienName: catOut.p1AlienName,
            score: catOut.p1Score,
            pointsAwarded: catOut.p1Points,
          },
          {
            playerId: room.players[1]?.playerId ?? "p2",
            alienId: catOut.p2AlienId,
            alienName: catOut.p2AlienName,
            score: catOut.p2Score,
            pointsAwarded: catOut.p2Points,
          },
        ];

    const left = room.players.length <= 2
      ? scores.find((s) => s.playerId === room.players[0]?.playerId) ?? scores[0]
      : scores[0];
    const right = room.players.length <= 2
      ? scores.find((s) => s.playerId === room.players[1]?.playerId) ?? scores[1]
      : scores[1];

    this.categoryTitle.setText(`ROUND ${this.stepIndex + 1}/6: ${label.toUpperCase()}`);
    this.p1CardText.setText(`${nameOf(left.playerId)}\n${left.alienName} — ${left.score}`);
    this.p2CardText.setText(right ? `${nameOf(right.playerId)}\n${right.alienName} — ${right.score}` : "");

    const k1 = `alien_${left.alienId}`;
    if (this.textures.exists(k1)) {
      this.p1Img.setTexture(k1).setVisible(true);
      this.p1Img.setScale(Math.min(130 / this.p1Img.width, 115 / this.p1Img.height));
    } else {
      this.p1Img.setVisible(false);
    }
    const k2 = right ? `alien_${right.alienId}` : "";
    if (k2 && this.textures.exists(k2)) {
      this.p2Img.setTexture(k2).setVisible(true);
      this.p2Img.setScale(Math.min(130 / this.p2Img.width, 115 / this.p2Img.height));
    } else {
      this.p2Img.setVisible(false);
    }

    this.p1Bar.width = 0;
    this.p2Bar.width = 0;

    const dur = sound.reducedMotion ? 50 : 500;
    this.tweens.add({ targets: this.p1Bar, width: (left.score / 100) * 300, duration: dur });
    if (right) {
      this.tweens.add({ targets: this.p2Bar, width: (right.score / 100) * 300, duration: dur });
    }

    scores.forEach((s) => {
      this.runningPoints[s.playerId] = (this.runningPoints[s.playerId] ?? 0) + s.pointsAwarded;
    });
    this.scoreboardText.setText(
      room.players.map((p) => `${p.displayName}: ${(this.runningPoints[p.playerId] ?? 0).toFixed(1)}`).join("  |  ")
    );

    if (catOut.tie) {
      this.verdictText.setColor(HEX.ENERGY_GLOW).setText("CATEGORY TIE!");
      VfxEngine.emitShockwave(this, 640, 330, COLORS.ENERGY_GLOW, 150);
    } else {
      const winnerName = catOut.winnerPlayerId ? nameOf(catOut.winnerPlayerId) : nameOf(left.playerId);
      this.verdictText.setColor(HEX.OMNITRIX_GREEN).setText(`${winnerName} WINS ${label.toUpperCase()}!`);
      const leftWon = catOut.winnerPlayerId === left.playerId;
      VfxEngine.emitProjectile(
        this,
        leftWon ? 340 : 940,
        320,
        leftWon ? 940 : 340,
        320,
        leftWon ? COLORS.OMNITRIX_GREEN : COLORS.ENERGY_GLOW,
        () => {
          VfxEngine.flashTarget(this, leftWon ? this.p2Img : this.p1Img);
          VfxEngine.shakeCamera(this, 0.008, 160);
        }
      );
    }

    this.stepIndex++;
    this.time.delayedCall(sound.reducedMotion ? 600 : 1800, () => {
      this.revealNext(room, outcome);
    });
  }
}
