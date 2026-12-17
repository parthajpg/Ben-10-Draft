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
      .text(640, 48, "PLAYER PROGRESS, COINS & MATCH HISTORY", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "28px",
        fontStyle: "bold",
        color: HEX.OMNITRIX_GREEN,
      })
      .setOrigin(0.5);

    // Left: My Progress & Coins + Recent Coin Ledger
    this.add.rectangle(230, 345, 400, 470, COLORS.PANEL_BG, 0.94).setStrokeStyle(1, COLORS.OMNITRIX_GREEN);
    this.add.text(50, 128, "MY PROGRESS & COINS", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "16px",
      fontStyle: "bold",
      color: HEX.ENERGY_GLOW,
    });
    const progText = this.add.text(50, 162, "Loading profile...", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "13px",
      color: HEX.PLATINUM_WHITE,
      lineSpacing: 6,
      wordWrap: { width: 360 },
    });

    // Center: Unified Match History
    this.add.rectangle(670, 345, 430, 470, COLORS.PANEL_BG, 0.94).setStrokeStyle(1, COLORS.METALLIC_SHADOW);
    this.add.text(475, 128, "RECENT MATCHES (DRAFT & AUCTION)", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "16px",
      fontStyle: "bold",
      color: HEX.ENERGY_GLOW,
    });
    const listText = this.add.text(475, 162, "Loading matches...", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "12px",
      color: HEX.PLATINUM_WHITE,
      lineSpacing: 8,
      wordWrap: { width: 390 },
    });

    // Right: Leaderboard
    this.add.rectangle(1070, 345, 320, 470, COLORS.PANEL_BG, 0.94).setStrokeStyle(1, COLORS.METALLIC_SHADOW);
    this.add.text(930, 128, "TOP HEROES", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "16px",
      fontStyle: "bold",
      color: HEX.ENERGY_GLOW,
    });
    const boardText = this.add.text(930, 162, "Loading...", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "12px",
      color: HEX.PLATINUM_WHITE,
      lineSpacing: 8,
      wordWrap: { width: 280 },
    });

    const pid = localStorage.getItem("ben10_profile_id");
    if (pid) {
      api
        .getPlayerProfile(pid)
        .then(({ profile: p, transactions }) => {
          if (!this.scene.isActive()) return;
          const txLines = transactions
            .slice(0, 8)
            .map((t) => `${t.amount >= 0 ? "+" : ""}${t.amount} • ${t.reason}`)
            .join("\n");
          progText.setText(
            `Hero: ${p.displayName}\nRank: ${p.rankTitle} (${p.xp} XP)\nOmnitrix Coins: ${p.coins}\nRecord: ${p.wins}W - ${p.losses}L - ${p.draws}D (${p.matchesPlayed} played)\nStreak: ${p.currentStreak} (Best: ${p.bestStreak})\n\nRECENT COIN LOG:\n${txLines || "No transactions yet"}`
          );
        })
        .catch(() => {
          if (this.scene.isActive()) progText.setText("Profile unavailable.");
        });
    } else {
      progText.setText("Play or return to menu to initialize your Omnitrix profile.");
    }

    api
      .getHistory()
      .then((matches) => {
        if (!this.scene.isActive()) return;
        if (!matches.length) {
          listText.setText("No completed matches recorded yet.");
          return;
        }
        listText.setText(
          matches
            .slice(0, 12)
            .map((m) => {
              const tag = m.mode || "DRAFT";
              const summary = m.playersSummary || `${m.player1Name} vs ${m.player2Name}`;
              const res = m.draw ? "DRAW" : `Winner: ${m.winnerName}`;
              return `[${tag} • ${m.roomCode}] ${summary}\n  → ${res}`;
            })
            .join("\n")
        );
      })
      .catch((e) => {
        if (this.scene.isActive()) listText.setColor(HEX.DANGER).setText(`Error: ${(e as Error).message}`);
      });

    api
      .getLeaderboard()
      .then((leaders) => {
        if (!this.scene.isActive()) return;
        if (!leaders.length) {
          boardText.setText("No players ranked yet.");
          return;
        }
        boardText.setText(
          leaders
            .slice(0, 12)
            .map((p, i) => `${i + 1}. ${p.displayName} (${p.wins}W, ${p.coins}c)`)
            .join("\n")
        );
      })
      .catch(() => {
        if (this.scene.isActive()) boardText.setText("Leaderboard unavailable.");
      });

    makeButton(this, 640, 640, 220, 44, "BACK TO MENU", () => this.scene.start("MenuScene"), true);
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
