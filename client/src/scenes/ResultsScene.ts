import Phaser from "phaser";
import { sound } from "../audio/SoundManager";
import { matchSocket } from "../net/MatchSocket";
import { COLORS, HEX } from "../theme";
import { CATEGORIES } from "../types";
import { makeButton } from "../ui/UiHelpers";
import { BackgroundFx } from "../vfx/BackgroundFx";
import { VfxEngine } from "../vfx/VfxEngine";

export class ResultsScene extends Phaser.Scene {
  private statusText!: Phaser.GameObjects.Text;
  private unsubMsg?: () => void;

  constructor() {
    super("ResultsScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.ALIEN_BLACK);
    BackgroundFx.attach(this, COLORS.OMNITRIX_GREEN);
    const room = matchSocket.latestRoom;
    const outcome = room?.battleOutcome;
    if (!room || !outcome) {
      this.scene.start("MenuScene");
      return;
    }

    const p1Name = room.players[0]?.displayName ?? "Player 1";
    const p2Name = room.players[1]?.displayName ?? "Player 2";
    const iWon = !outcome.draw && outcome.winnerPlayerId === room.youPlayerId;

    if (outcome.draw || iWon) {
      sound.playVictory();
      VfxEngine.emitVictoryConfetti(this, 640, 140);
    } else {
      sound.playDefeat();
    }

    const headline = outcome.draw
      ? "DRAW MATCH!"
      : iWon
        ? "VICTORY!"
        : "DEFEAT";

    this.add
      .text(640, 56, headline, {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "40px",
        fontStyle: "bold",
        color: outcome.draw ? HEX.ENERGY_GLOW : iWon ? HEX.OMNITRIX_GREEN : HEX.DANGER,
      })
      .setOrigin(0.5);

    this.add
      .text(
        640,
        106,
        `${p1Name}: ${outcome.player1TotalPoints.toFixed(1)} pts   |   ${p2Name}: ${outcome.player2TotalPoints.toFixed(1)} pts`,
        {
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "20px",
          color: HEX.PLATINUM_WHITE,
        }
      )
      .setOrigin(0.5);

    // Category table
    outcome.categories.forEach((c, idx) => {
      const y = 170 + idx * 62;
      const catLabel = CATEGORIES.find((x) => x.key === c.category)?.label ?? c.category;
      this.add.rectangle(640, y, 960, 52, COLORS.PANEL_BG).setStrokeStyle(1, COLORS.METALLIC_SHADOW);

      this.add
        .text(200, y, catLabel.toUpperCase(), {
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "15px",
          fontStyle: "bold",
          color: HEX.OMNITRIX_GREEN,
        })
        .setOrigin(0, 0.5);

      this.add
        .text(520, y, `${c.p1AlienName} (${c.p1Score})`, {
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "16px",
          color: c.p1Points >= c.p2Points ? HEX.ENERGY_GLOW : HEX.MUTED,
        })
        .setOrigin(0.5);

      this.add
        .text(640, y, "VS", {
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "14px",
          color: HEX.MUTED,
        })
        .setOrigin(0.5);

      this.add
        .text(760, y, `${c.p2AlienName} (${c.p2Score})`, {
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "16px",
          color: c.p2Points >= c.p1Points ? HEX.ENERGY_GLOW : HEX.MUTED,
        })
        .setOrigin(0.5);

      this.add
        .text(1080, y, c.tie ? "TIE" : c.p1Points > c.p2Points ? p1Name : p2Name, {
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "14px",
          fontStyle: "bold",
          color: HEX.PLATINUM_WHITE,
        })
        .setOrigin(1, 0.5);
    });

    this.statusText = this.add
      .text(640, 560, "", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "15px",
        color: HEX.ENERGY_GLOW,
      })
      .setOrigin(0.5);

    makeButton(
      this,
      360,
      625,
      220,
      46,
      "REMATCH",
      () => {
        matchSocket.requestRematch();
        this.statusText.setText("Rematch requested — waiting for opponent...");
      },
      true
    );

    makeButton(this, 640, 625, 220, 46, "COPY RESULT", () => {
      const summary = `Ben 10 Alien Draft Battle (${room.roomCode}): ${p1Name} ${outcome.player1TotalPoints} - ${outcome.player2TotalPoints} ${p2Name}`;
      navigator.clipboard?.writeText(summary).catch(() => {});
      this.statusText.setText("Match summary copied to clipboard!");
    });

    makeButton(this, 920, 625, 220, 46, "MAIN MENU", () => {
      matchSocket.disconnect();
      this.scene.start("MenuScene");
    });

    this.unsubMsg = matchSocket.onMessage((msg) => {
      if (!this.scene.isActive()) return;
      if (msg.type === "REMATCH_READY" || matchSocket.latestRoom?.state === "READY_CHECK") {
        this.scene.start("LobbyScene");
      }
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubMsg?.();
      this.unsubMsg = undefined;
    });
  }

  shutdown(): void {
    this.unsubMsg?.();
  }
}
