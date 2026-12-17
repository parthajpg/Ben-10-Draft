import Phaser from "phaser";
import { auctionSocket, AuctionSnapshot, AuctionVerdict } from "../net/AuctionSocket";
import { clearActiveSession } from "../net/ActiveSession";
import { AlienDto } from "../types";
import { COLORS, HEX } from "../theme";
import { AlienCard } from "../ui/AlienCard";
import { makeButton } from "../ui/UiHelpers";
import { BackgroundFx } from "../vfx/BackgroundFx";
import { VfxEngine } from "../vfx/VfxEngine";

export class AuctionBattleScene extends Phaser.Scene {
  private scoreBanner!: Phaser.GameObjects.Text;
  private stageContainer!: Phaser.GameObjects.Container;
  private revealIndex = 0;
  private showingSummary = false;
  private autoTimer?: Phaser.Time.TimerEvent;
  private unsubMsg?: () => void;
  private unsubErr?: () => void;

  constructor() {
    super("AuctionBattleScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.ALIEN_BLACK);
    BackgroundFx.attach(this, COLORS.OMNITRIX_GREEN);

    this.add.rectangle(640, 38, 1280, 76, COLORS.PANEL_BG).setStrokeStyle(1, COLORS.METALLIC_SHADOW);
    this.add.text(32, 22, "CANON LORE BATTLE JUDGMENT", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "24px",
      fontStyle: "bold",
      color: HEX.OMNITRIX_GREEN,
    });

    this.scoreBanner = this.add
      .text(1248, 38, "", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "18px",
        fontStyle: "bold",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(1, 0.5);

    this.stageContainer = this.add.container(0, 0);
    this.revealIndex = 0;
    this.showingSummary = false;

    this.unsubMsg = auctionSocket.onMessage(() => {
      if (!this.scene.isActive()) return;
      if (auctionSocket.latest) this.renderSnapshot(auctionSocket.latest);
    });

    this.unsubErr = auctionSocket.onError((msg) => {
      if (!this.scene.isActive()) return;
      this.scoreBanner.setColor(HEX.DANGER).setText(msg);
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubMsg?.();
      this.unsubErr?.();
      this.autoTimer?.remove(false);
    });

    if (auctionSocket.latest) {
      this.renderSnapshot(auctionSocket.latest);
    }
  }

  private renderSnapshot(snap: AuctionSnapshot): void {
    this.stageContainer.removeAll(true);

    if (!snap.results) {
      this.scoreBanner.setText("AI JUDGE ANALYZING...");
      const analyzing = this.add
        .text(
          640,
          340,
          "AI LORE JUDGE IS EVALUATING CANON FEATS\nFOR SLOTS S1 – S5...\n\nAnalyzing official abilities, counters, and weaknesses.",
          {
            fontFamily: "Segoe UI, sans-serif",
            fontSize: "22px",
            fontStyle: "bold",
            color: HEX.ENERGY_GLOW,
            align: "center",
          }
        )
        .setOrigin(0.5);
      this.stageContainer.add(analyzing);
      VfxEngine.emitShockwave(this, 640, 340, COLORS.OMNITRIX_GREEN, 160);
      return;
    }

    const res = snap.results;
    const standings = snap.players
      .map((p) => `${p.displayName}: ${res.playerWins?.[p.playerId] ?? 0}`)
      .join("  |  ");
    this.scoreBanner.setFontSize("14px").setText(standings);

    if (this.showingSummary || this.revealIndex >= res.verdicts.length) {
      this.renderFinalSummary(snap);
      return;
    }

    const verdict = res.verdicts[this.revealIndex];
    const mp = res.matchupPlayers?.[this.revealIndex];
    const p1 = mp?.playerAName || snap.players[0]?.displayName || "Player 1";
    const p2 = mp?.playerBName || snap.players[1]?.displayName || "Player 2";
    this.renderSingleVerdict(snap, verdict, p1, p2);
  }

  private renderSingleVerdict(
    snap: AuctionSnapshot,
    v: AuctionVerdict,
    p1Name: string,
    p2Name: string
  ): void {
    const res = snap.results!;
    const slotTitle = this.add
      .text(640, 110, `MATCHUP ${this.revealIndex + 1} OF ${res.verdicts.length} — SLOT ${v.slot}`, {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "20px",
        fontStyle: "bold",
        color: HEX.ENERGY_GLOW,
        letterSpacing: 2,
      })
      .setOrigin(0.5);
    this.stageContainer.add(slotTitle);

    const allAcquired = [...(snap.myAcquired || []), ...(snap.opponentAcquired || [])];
    const makeStubAlien = (id: string, name: string): AlienDto => {
      const found = allAcquired.find((a) => a.id === id);
      if (found) return found;
      return {
        id,
        name,
        series: "Ben 10",
        rarity: "RARE",
        description: "",
        specialAbility: "",
        strengths: "",
        weaknesses: "",
        stats: { IQ: 0, STRENGTH: 0, SPEED: 0, DURABILITY: 0, BATTLE_IQ: 0, SPECIAL_ABILITY: 0 },
        portraitPath: `assets/aliens/${id}.svg`,
        battleArtPath: `assets/aliens/${id}.svg`,
        assetStatus: "PLACEHOLDER",
      };
    };

    const p1Label = this.add
      .text(250, 154, p1Name, {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "16px",
        fontStyle: "bold",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(0.5);
    const p2Label = this.add
      .text(1030, 154, p2Name, {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "16px",
        fontStyle: "bold",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(0.5);

    const card1 = new AlienCard(this, {
      x: 250,
      y: 295,
      width: 210,
      height: 245,
      alien: makeStubAlien(v.alienAId, v.alienAName),
    });
    const card2 = new AlienCard(this, {
      x: 1030,
      y: 295,
      width: 210,
      height: 245,
      alien: makeStubAlien(v.alienBId, v.alienBName),
    });
    const vsText = this.add
      .text(640, 215, "VS", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "40px",
        fontStyle: "bold",
        color: HEX.OMNITRIX_GREEN,
      })
      .setOrigin(0.5);

    let outcomeLabel = "DRAW";
    let outcomeColor: string = HEX.ENERGY_GLOW;
    if (v.verdict === "PLAYER_1_WIN") {
      outcomeLabel = `${p1Name.toUpperCase()} WINS (${v.alienAName})`;
      outcomeColor = HEX.OMNITRIX_GREEN;
    } else if (v.verdict === "PLAYER_2_WIN") {
      outcomeLabel = `${p2Name.toUpperCase()} WINS (${v.alienBName})`;
      outcomeColor = HEX.OMNITRIX_GREEN;
    } else if (v.verdict === "NEEDS_REVIEW") {
      outcomeLabel = "NEEDS CANON REVIEW";
      outcomeColor = HEX.DANGER;
    }

    const panel = this.add
      .rectangle(640, 400, 480, 275, COLORS.PANEL_BG, 0.94)
      .setStrokeStyle(2, COLORS.OMNITRIX_GREEN);
    const outcomeText = this.add
      .text(640, 290, outcomeLabel, {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "19px",
        fontStyle: "bold",
        color: outcomeColor,
        align: "center",
        wordWrap: { width: 440 },
      })
      .setOrigin(0.5);

    const metaText = this.add
      .text(
        640,
        326,
        `Confidence: ${v.confidence || "N/A"}  |  Basis: ${v.evidenceBasis || "HYPOTHETICAL"}`,
        {
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "12px",
          color: HEX.MUTED,
        }
      )
      .setOrigin(0.5);

    const bodyText = this.add
      .text(
        640,
        420,
        `${v.explanation || ""}\n\nAbilities: ${v.abilitiesConsidered || "-"}\nCounters: ${v.countersConsidered || "-"}`,
        {
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "13px",
          color: HEX.PLATINUM_WHITE,
          align: "left",
          wordWrap: { width: 440 },
        }
      )
      .setOrigin(0.5);

    this.stageContainer.add([p1Label, p2Label, card1, card2, vsText, panel, outcomeText, metaText, bodyText]);

    VfxEngine.emitProjectile(this, 360, 295, 640, 215, COLORS.OMNITRIX_GREEN);
    VfxEngine.emitShockwave(this, 640, 215, COLORS.ENERGY_GLOW, 130);
    VfxEngine.shakeCamera(this, 0.005, 160);

    const nextLabel =
      this.revealIndex + 1 < res.verdicts.length ? "NEXT SLOT →" : "VIEW FINAL RESULTS →";
    const nextBtn = makeButton(
      this,
      540,
      625,
      210,
      42,
      nextLabel,
      () => {
        this.autoTimer?.remove(false);
        this.revealIndex += 1;
        this.renderSnapshot(snap);
      },
      true
    );
    const skipBtn = makeButton(this, 760, 625, 190, 42, "FINAL SUMMARY", () => {
      this.autoTimer?.remove(false);
      this.showingSummary = true;
      this.renderSnapshot(snap);
    });
    this.stageContainer.add([nextBtn, skipBtn]);

    this.autoTimer?.remove(false);
    this.autoTimer = this.time.delayedCall(5500, () => {
      if (!this.scene.isActive()) return;
      this.revealIndex += 1;
      this.renderSnapshot(snap);
    });
  }

  private renderFinalSummary(snap: AuctionSnapshot): void {
    const res = snap.results!;
    const winnerPlayer = snap.players.find((p) => p.playerId === res.winnerPlayerId);

    let headline = "MATCH DRAW";
    if (winnerPlayer) {
      headline = `${winnerPlayer.displayName.toUpperCase()} WINS AUCTION MODE!`;
    } else if (res.needsReviewCount > 0) {
      headline = "TIED / AWAITING CANON REVIEW";
    }

    const title = this.add
      .text(640, 118, headline, {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "30px",
        fontStyle: "bold",
        color: res.winnerPlayerId ? HEX.ENERGY_GLOW : HEX.PLATINUM_WHITE,
      })
      .setOrigin(0.5);

    const standingsText = snap.players
      .map((p) => `${p.displayName}: ${res.playerWins?.[p.playerId] ?? 0} WINS`)
      .join("   |   ");
    const sub = this.add
      .text(
        640,
        156,
        `${standingsText}   |   DRAWS: ${res.draws}`,
        {
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "14px",
          color: HEX.PLATINUM_WHITE,
          wordWrap: { width: 1120 },
          align: "center",
        }
      )
      .setOrigin(0.5);

    this.stageContainer.add([title, sub]);

    // Show the decisive final matchup for each of the 5 slots S1-S5
    const slots = ["S1", "S2", "S3", "S4", "S5"];
    slots.forEach((slotKey, idx) => {
      let lastIdx = -1;
      res.verdicts.forEach((v, vi) => {
        if (v.slot === slotKey) lastIdx = vi;
      });
      if (lastIdx < 0) return;
      const v = res.verdicts[lastIdx];
      const mp = res.matchupPlayers?.[lastIdx];
      const pAName = mp?.playerAName || snap.players[0]?.displayName || "Player 1";
      const pBName = mp?.playerBName || snap.players[1]?.displayName || "Player 2";

      const y = 225 + idx * 78;
      const row = this.add
        .rectangle(640, y, 1080, 66, COLORS.PANEL_BG, 0.92)
        .setStrokeStyle(1, COLORS.METALLIC_SHADOW);

      let winnerTag: string = v.verdict;
      if (v.verdict === "PLAYER_1_WIN") winnerTag = `${pAName} WINS — ${v.alienAName}`;
      else if (v.verdict === "PLAYER_2_WIN") winnerTag = `${pBName} WINS — ${v.alienBName}`;

      const rowText = this.add
        .text(
          120,
          y - 16,
          `${v.slot}: ${v.alienAName} vs ${v.alienBName}  →  ${winnerTag} (${v.confidence})`,
          {
            fontFamily: "Segoe UI, sans-serif",
            fontSize: "15px",
            fontStyle: "bold",
            color: v.verdict === "NEEDS_REVIEW" ? HEX.DANGER : HEX.OMNITRIX_GREEN,
          }
        );

      const reason = this.add.text(120, y + 6, v.explanation || "", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "12px",
        color: HEX.PLATINUM_WHITE,
        wordWrap: { width: 1020 },
      });

      this.stageContainer.add([row, rowText, reason]);
    });

    if (res.winnerPlayerId) {
      VfxEngine.emitVictoryConfetti(this, 640, 260);
    }

    const menuBtn = makeButton(
      this,
      640,
      650,
      260,
      46,
      "RETURN TO MAIN MENU",
      () => {
        clearActiveSession();
        auctionSocket.disconnect();
        this.scene.start("MenuScene");
      },
      true
    );
    this.stageContainer.add(menuBtn);
  }
}
