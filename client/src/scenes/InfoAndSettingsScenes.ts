import Phaser from "phaser";
import { sound } from "../audio/SoundManager";
import { api } from "../net/ApiClient";
import { COLORS, HEX } from "../theme";
import { makeButton } from "../ui/UiHelpers";

export class HowToPlayScene extends Phaser.Scene {
  constructor() {
    super("HowToPlayScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.ALIEN_BLACK);
    this.add
      .text(640, 70, "HOW TO PLAY", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "32px",
        fontStyle: "bold",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(0.5);

    const rules = [
      "1. Create a Room and share the 8-character code or invite link with a friend.",
      "2. Both players receive the same shared pool of 12 Ben 10 aliens.",
      "3. Players alternate turns drafting 1 alien and placing it into 1 of 6 battle categories:",
      "   IQ, Strength, Speed, Durability, Battle IQ, and Special Ability.",
      "4. Your opponent's category placements stay hidden until both lineups are locked.",
      "5. Each category awards 1 point to the higher score (0.5 each on ties).",
      "6. Rarity adds prestige, not automatic wins — a Common alien can beat a Mythic in its specialty!",
    ].join("\n\n");

    this.add
      .text(640, 350, rules, {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "18px",
        color: HEX.PLATINUM_WHITE,
        wordWrap: { width: 920 },
        lineSpacing: 8,
      })
      .setOrigin(0.5);

    makeButton(this, 640, 620, 220, 44, "BACK TO MENU", () => this.scene.start("MenuScene"), true);
  }
}

export class HistoryScene extends Phaser.Scene {
  constructor() {
    super("HistoryScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.ALIEN_BLACK);
    this.add
      .text(640, 60, "RECENT MATCH HISTORY", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "30px",
        fontStyle: "bold",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(0.5);

    const listText = this.add
      .text(640, 340, "Loading...", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "17px",
        color: HEX.MUTED,
        align: "center",
        lineSpacing: 10,
      })
      .setOrigin(0.5);

    api
      .getHistory()
      .then((matches) => {
        if (!matches.length) {
          listText.setText("No completed matches recorded yet.");
          return;
        }
        listText.setColor(HEX.PLATINUM_WHITE).setText(
          matches
            .slice(0, 10)
            .map(
              (m) =>
                `[${m.roomCode}] ${m.player1Name} (${m.player1Points}) vs ${m.player2Name} (${m.player2Points}) — ${
                  m.draw ? "DRAW" : `Winner: ${m.winnerName}`
                }`
            )
            .join("\n")
        );
      })
      .catch((e) => listText.setColor(HEX.DANGER).setText(`Error: ${(e as Error).message}`));

    makeButton(this, 640, 625, 220, 44, "BACK TO MENU", () => this.scene.start("MenuScene"), true);
  }
}

export class SettingsScene extends Phaser.Scene {
  private soundLabel!: Phaser.GameObjects.Text;
  private motionLabel!: Phaser.GameObjects.Text;

  constructor() {
    super("SettingsScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.ALIEN_BLACK);
    this.add
      .text(640, 70, "SETTINGS", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "32px",
        fontStyle: "bold",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(0.5);

    this.soundLabel = this.add
      .text(640, 220, "", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "20px",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(0.5);

    makeButton(this, 640, 275, 260, 44, "TOGGLE SOUND", () => {
      sound.muted = !sound.muted;
      this.refreshLabels();
    });

    this.motionLabel = this.add
      .text(640, 370, "", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "20px",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(0.5);

    makeButton(this, 640, 425, 260, 44, "TOGGLE REDUCED MOTION", () => {
      sound.reducedMotion = !sound.reducedMotion;
      this.refreshLabels();
    });

    makeButton(this, 640, 580, 220, 44, "BACK TO MENU", () => this.scene.start("MenuScene"), true);
    this.refreshLabels();
  }

  private refreshLabels(): void {
    this.soundLabel.setText(`Audio SFX: ${sound.muted ? "MUTED" : "ON"}`);
    this.motionLabel.setText(`Reduced Motion: ${sound.reducedMotion ? "ON" : "OFF"}`);
  }
}
