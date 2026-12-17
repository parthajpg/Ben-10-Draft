import Phaser from "phaser";
import { api } from "../net/ApiClient";
import { isSupabaseConfigured, signInWithGoogle, signOutGoogle } from "../net/SupabaseAuth";
import { COLORS, HEX } from "../theme";
import { AlienDto, CoinTransactionDto, MatchSummary, PlayerProfileDto } from "../types";
import { AlienCard } from "../ui/AlienCard";
import { makeButton } from "../ui/UiHelpers";
import { BackgroundFx } from "../vfx/BackgroundFx";

export class ProfileScene extends Phaser.Scene {
  private contentContainer!: Phaser.GameObjects.Container;
  private statusText!: Phaser.GameObjects.Text;
  private aliens: AlienDto[] = [];

  constructor() {
    super("ProfileScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.ALIEN_BLACK);
    BackgroundFx.attach(this, COLORS.OMNITRIX_GREEN);

    // Top bar
    this.add.rectangle(640, 36, 1280, 72, COLORS.PANEL_BG).setStrokeStyle(1, COLORS.METALLIC_SHADOW);
    makeButton(this, 100, 36, 150, 38, "← MAIN MENU", () => this.scene.start("MenuScene"));
    this.add
      .text(640, 36, "HERO PROFILE", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "24px",
        fontStyle: "bold",
        color: HEX.PLATINUM_WHITE,
        letterSpacing: 2,
      })
      .setOrigin(0.5);

    this.statusText = this.add
      .text(640, 695, "", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "13px",
        color: HEX.ENERGY_GLOW,
      })
      .setOrigin(0.5);

    this.contentContainer = this.add.container(0, 0);
    this.loadProfile();
  }

  private async loadProfile(): Promise<void> {
    this.contentContainer.removeAll(true);
    const loading = this.add
      .text(640, 360, "LOADING PROFILE...", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "20px",
        color: HEX.OMNITRIX_GREEN,
      })
      .setOrigin(0.5);
    this.contentContainer.add(loading);

    try {
      const [profile, allAliens] = await Promise.all([api.syncPlayerSession(), api.getAliens()]);
      if (!this.scene.isActive()) return;
      this.aliens = allAliens;

      const [detail, myMatches] = await Promise.all([
        api.getPlayerProfile(profile.profileId).catch(() => ({ profile, transactions: [] as CoinTransactionDto[] })),
        api.getHistory(profile.profileId).catch(() => [] as MatchSummary[]),
      ]);
      if (!this.scene.isActive()) return;

      this.renderClashProfile(detail.profile, detail.transactions, myMatches);
    } catch (e) {
      if (!this.scene.isActive()) return;
      this.contentContainer.removeAll(true);
      this.statusText.setColor(HEX.DANGER).setText(`Failed to load profile: ${(e as Error).message}`);
    }
  }

  private renderClashProfile(
    p: PlayerProfileDto,
    transactions: CoinTransactionDto[],
    myMatches: MatchSummary[]
  ): void {
    this.contentContainer.removeAll(true);

    // 1. Clash Royale-style Top Banner
    const banner = this.add
      .rectangle(640, 148, 1200, 124, 0x16222f, 0.96)
      .setStrokeStyle(2, 0x3b82f6);
    this.contentContainer.add(banner);

    // Level Shield Badge (left of banner)
    const shield = this.add.circle(115, 148, 40, 0x1d4ed8, 1).setStrokeStyle(3, 0xfbbf24);
    const lvlNum = this.add
      .text(115, 142, `${p.level ?? 1}`, {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "26px",
        fontStyle: "bold",
        color: "#ffffff",
      })
      .setOrigin(0.5);
    const lvlTag = this.add
      .text(115, 169, "LVL", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "10px",
        fontStyle: "bold",
        color: "#fde68a",
      })
      .setOrigin(0.5);
    this.contentContainer.add([shield, lvlNum, lvlTag]);

    // Player Name, Account Status & XP Progress Bar
    const acctBadge = p.guest ? "GUEST PROFILE (LOCAL)" : `GOOGLE: ${p.email || "VERIFIED"}`;
    const nameTxt = this.add.text(178, 102, p.displayName.toUpperCase(), {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "24px",
      fontStyle: "bold",
      color: HEX.PLATINUM_WHITE,
    });
    const arenaTxt = this.add.text(178, 132, `${p.rankTitle}   •   ${acctBadge}`, {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "13px",
      color: p.guest ? "#fbbf24" : HEX.ENERGY_GLOW,
    });

    // XP Bar
    const curLevelXp = p.xp % 200;
    const xpRatio = Math.min(1, curLevelXp / 200);
    const xpBg = this.add.rectangle(348, 174, 340, 16, 0x0b1118, 1).setStrokeStyle(1, 0x3b82f6);
    const xpFill = this.add.rectangle(178 + (340 * xpRatio) / 2, 174, Math.max(4, 340 * xpRatio), 12, 0x38bdf8, 1);
    const xpLbl = this.add
      .text(348, 174, `XP ${curLevelXp} / 200 (Total ${p.xp})`, {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "10px",
        fontStyle: "bold",
        color: "#ffffff",
      })
      .setOrigin(0.5);
    this.contentContainer.add([nameTxt, arenaTxt, xpBg, xpFill, xpLbl]);

    // Trophies & Coins Pills (Center-Right of Banner)
    const trophyBox = this.add.rectangle(690, 148, 170, 74, 0x101820, 0.95).setStrokeStyle(2, 0xf59e0b);
    const trophyVal = this.add
      .text(690, 138, `🏆 ${p.trophies ?? 0}`, {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "24px",
        fontStyle: "bold",
        color: "#fbbf24",
      })
      .setOrigin(0.5);
    const trophyLbl = this.add
      .text(690, 168, "TROPHIES", { fontFamily: "Segoe UI, sans-serif", fontSize: "11px", color: HEX.MUTED })
      .setOrigin(0.5);

    const coinBox = this.add.rectangle(880, 148, 170, 74, 0x101820, 0.95).setStrokeStyle(2, COLORS.OMNITRIX_GREEN);
    const coinVal = this.add
      .text(880, 138, `🪙 ${p.coins}`, {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "24px",
        fontStyle: "bold",
        color: HEX.ENERGY_GLOW,
      })
      .setOrigin(0.5);
    const coinLbl = this.add
      .text(880, 168, "OMNITRIX COINS", { fontFamily: "Segoe UI, sans-serif", fontSize: "11px", color: HEX.MUTED })
      .setOrigin(0.5);
    this.contentContainer.add([trophyBox, trophyVal, trophyLbl, coinBox, coinVal, coinLbl]);

    // Google Sign-In / Sign-Out button on right of Banner
    if (p.guest) {
      const signBtn = makeButton(
        this,
        1105,
        148,
        210,
        46,
        isSupabaseConfigured() ? "GOOGLE SIGN IN" : "AUTH NOT SET",
        async () => {
          try {
            this.statusText.setText("Redirecting to Google Sign-In...");
            await signInWithGoogle();
          } catch (e) {
            this.statusText.setColor(HEX.DANGER).setText((e as Error).message);
          }
        },
        true
      );
      this.contentContainer.add(signBtn);
    } else {
      const signOutBtn = makeButton(this, 1105, 148, 190, 44, "SIGN OUT", async () => {
        await signOutGoogle();
        this.loadProfile();
      });
      this.contentContainer.add(signOutBtn);
    }

    // 2. Left Column: Stats Grid (2x3 Clash Royale Stat Cards)
    const winRate = p.matchesPlayed > 0 ? Math.round((p.wins / p.matchesPlayed) * 100) : 0;
    const statTiles: Array<[string, string, string]> = [
      ["WINS", `${p.wins}`, HEX.OMNITRIX_GREEN],
      ["LOSSES", `${p.losses}`, HEX.DANGER],
      ["WIN RATE", `${winRate}%`, "#38bdf8"],
      ["STREAK", `${p.currentStreak}`, "#fbbf24"],
      ["BEST STREAK", `${p.bestStreak}`, "#f59e0b"],
      ["MATCHES", `${p.matchesPlayed}`, HEX.PLATINUM_WHITE],
    ];
    statTiles.forEach(([lbl, val, col], idx) => {
      const c = idx % 3;
      const r = Math.floor(idx / 3);
      const tx = 135 + c * 155;
      const ty = 278 + r * 88;
      const tile = this.add.rectangle(tx, ty, 144, 76, COLORS.PANEL_BG, 0.95).setStrokeStyle(1, COLORS.METALLIC_SHADOW);
      const vTxt = this.add
        .text(tx, ty - 10, val, { fontFamily: "Segoe UI, sans-serif", fontSize: "24px", fontStyle: "bold", color: col })
        .setOrigin(0.5);
      const lTxt = this.add
        .text(tx, ty + 20, lbl, { fontFamily: "Segoe UI, sans-serif", fontSize: "11px", color: HEX.MUTED })
        .setOrigin(0.5);
      this.contentContainer.add([tile, vTxt, lTxt]);
    });

    // 3. Bottom-Left: Favorite Card Showcase (Clash Royale Favorite Card)
    const favBox = this.add.rectangle(290, 540, 454, 240, COLORS.PANEL_BG, 0.95).setStrokeStyle(1, 0xfbbf24);
    const favTitle = this.add.text(85, 434, "FAVORITE ALIEN BADGE", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "14px",
      fontStyle: "bold",
      color: "#fbbf24",
    });
    this.contentContainer.add([favBox, favTitle]);

    const favAlien =
      this.aliens.find((a) => a.id === p.favoriteAlienId) ||
      this.aliens[0];
    if (favAlien) {
      const card = new AlienCard(this, { x: 165, y: 552, width: 136, height: 170, alien: favAlien });
      const desc = this.add.text(255, 472, `${favAlien.name}\n(${favAlien.series} • ${favAlien.rarity})\n\n${favAlien.specialAbility}`, {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "13px",
        color: HEX.PLATINUM_WHITE,
        wordWrap: { width: 245 },
      });
      const cycleBtn = makeButton(this, 375, 616, 210, 38, "CHANGE FAVORITE →", async () => {
        if (!this.aliens.length) return;
        const curIdx = this.aliens.findIndex((a) => a.id === favAlien.id);
        const nextAlien = this.aliens[(curIdx + 1) % this.aliens.length];
        await api.setFavoriteAlien(nextAlien.id);
        this.loadProfile();
      });
      this.contentContainer.add([card, desc, cycleBtn]);
    }

    // 4. Right Column: Personal Battle Log & Coin Ledger
    const logBg = this.add.rectangle(895, 446, 680, 430, COLORS.PANEL_BG, 0.95).setStrokeStyle(1, COLORS.METALLIC_SHADOW);
    const battleHeader = this.add.text(580, 248, "MY BATTLE LOG (DRAFT & AUCTION)", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "15px",
      fontStyle: "bold",
      color: HEX.ENERGY_GLOW,
    });
    const battleBody = this.add.text(
      580,
      276,
      myMatches.length
        ? myMatches
            .slice(0, 7)
            .map((m) => {
              const mode = m.mode || "DRAFT";
              const res = m.draw ? "DRAW" : m.winnerName === p.displayName ? "VICTORY" : `WINNER: ${m.winnerName}`;
              return `[${mode} • ${m.roomCode}] ${m.playersSummary || `${m.player1Name} vs ${m.player2Name}`}  →  ${res}`;
            })
            .join("\n")
        : "No personal matches recorded yet. Play Draft or Auction Mode!",
      {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "12px",
        color: HEX.PLATINUM_WHITE,
        lineSpacing: 6,
        wordWrap: { width: 630 },
      }
    );

    const coinHeader = this.add.text(580, 468, "RECENT COIN REWARDS", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "15px",
      fontStyle: "bold",
      color: "#fbbf24",
    });
    const coinBody = this.add.text(
      580,
      496,
      transactions.length
        ? transactions
            .slice(0, 6)
            .map((t) => `${t.amount >= 0 ? "+" : ""}${t.amount} COINS  •  ${t.reason}`)
            .join("\n")
        : "No coin transactions yet.",
      {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "12px",
        color: HEX.PLATINUM_WHITE,
        lineSpacing: 6,
        wordWrap: { width: 630 },
      }
    );

    this.contentContainer.add([logBg, battleHeader, battleBody, coinHeader, coinBody]);
  }
}
