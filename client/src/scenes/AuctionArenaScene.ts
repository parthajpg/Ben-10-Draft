import Phaser from "phaser";
import { auctionSocket, AuctionSnapshot } from "../net/AuctionSocket";
import { COLORS, HEX } from "../theme";
import { AlienCard } from "../ui/AlienCard";
import { makeButton } from "../ui/UiHelpers";
import { BackgroundFx } from "../vfx/BackgroundFx";
import { VfxEngine } from "../vfx/VfxEngine";

export class AuctionArenaScene extends Phaser.Scene {
  private timerText!: Phaser.GameObjects.Text;
  private bidBanner!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private p1BudgetText!: Phaser.GameObjects.Text;
  private p2BudgetText!: Phaser.GameObjects.Text;
  private historyText!: Phaser.GameObjects.Text;
  private myRosterText!: Phaser.GameObjects.Text;
  private cardSlot!: Phaser.GameObjects.Container;
  private bidBtnsContainer!: Phaser.GameObjects.Container;
  private deadlineEpochMs: number | null = null;
  private unsubMsg?: () => void;
  private unsubErr?: () => void;

  constructor() {
    super("AuctionArenaScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.ALIEN_BLACK);
    BackgroundFx.attach(this, COLORS.OMNITRIX_GREEN);

    this.add.rectangle(640, 38, 1280, 76, COLORS.PANEL_BG).setStrokeStyle(1, COLORS.METALLIC_SHADOW);
    this.add.text(32, 22, "LIVE ALIEN AUCTION", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "24px",
      fontStyle: "bold",
      color: HEX.OMNITRIX_GREEN,
    });

    this.timerText = this.add
      .text(640, 38, "TIME: --s", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "22px",
        fontStyle: "bold",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(0.5);

    // Player budget panels
    this.add.rectangle(200, 170, 320, 120, COLORS.PANEL_BG).setStrokeStyle(2, COLORS.OMNITRIX_GREEN);
    this.p1BudgetText = this.add.text(200, 170, "", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "16px",
      align: "center",
      color: HEX.PLATINUM_WHITE,
    }).setOrigin(0.5);

    this.add.rectangle(1080, 170, 320, 120, COLORS.PANEL_BG).setStrokeStyle(2, COLORS.METALLIC_SHADOW);
    this.p2BudgetText = this.add.text(1080, 170, "", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "16px",
      align: "center",
      color: HEX.PLATINUM_WHITE,
    }).setOrigin(0.5);

    this.cardSlot = this.add.container(640, 275);

    this.bidBanner = this.add
      .text(640, 448, "NO BIDS YET", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "22px",
        fontStyle: "bold",
        color: HEX.ENERGY_GLOW,
      })
      .setOrigin(0.5);

    this.bidBtnsContainer = this.add.container(0, 0);

    // Bid history & roster panels
    this.add.rectangle(200, 440, 320, 340, COLORS.PANEL_BG).setStrokeStyle(1, COLORS.METALLIC_SHADOW);
    this.myRosterText = this.add.text(60, 290, "", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "14px",
      color: HEX.PLATINUM_WHITE,
      wordWrap: { width: 280 },
      lineSpacing: 6,
    });

    this.add.rectangle(1080, 440, 320, 340, COLORS.PANEL_BG).setStrokeStyle(1, COLORS.METALLIC_SHADOW);
    this.historyText = this.add.text(940, 290, "", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "13px",
      color: HEX.MUTED,
      wordWrap: { width: 280 },
      lineSpacing: 6,
    });

    this.statusText = this.add
      .text(640, 675, "", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "15px",
        color: HEX.ENERGY_GLOW,
      })
      .setOrigin(0.5);

    this.unsubMsg = auctionSocket.onMessage((msg) => {
      if (!this.scene.isActive()) return;
      const snap = auctionSocket.latest;
      if (!snap) return;
      if (snap.state === "LINEUP_PLACEMENT") {
        this.scene.start("AuctionPlacementScene");
        return;
      }
      if (msg.type === "BID_UPDATED") {
        VfxEngine.emitBurst(this, 640, 448, COLORS.ENERGY_GLOW, 10, 140);
      }
      this.renderSnap(snap);
    });

    this.unsubErr = auctionSocket.onError((err) => {
      if (!this.scene.isActive()) return;
      this.statusText.setColor(HEX.DANGER).setText(err);
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubMsg?.();
      this.unsubErr?.();
    });

    if (auctionSocket.latest) this.renderSnap(auctionSocket.latest);
  }

  update(): void {
    if (this.deadlineEpochMs) {
      const rem = Math.max(0, Math.ceil((this.deadlineEpochMs - Date.now()) / 1000));
      this.timerText.setText(`ROUND TIME: ${rem}s`).setColor(rem <= 5 ? HEX.DANGER : HEX.PLATINUM_WHITE);
    }
  }

  private renderSnap(s: AuctionSnapshot): void {
    this.deadlineEpochMs = s.auction.roundDeadlineEpochMs;
    const leftGroup = s.players.slice(0, 4);
    const rightGroup = s.players.slice(4, 8);
    const formatPlayer = (p: AuctionSnapshot["players"][number]) => {
      const you = p.playerId === s.youPlayerId ? " (YOU)" : "";
      const lead = p.playerId === s.auction.highestBidderId ? " ★" : "";
      return `${p.displayName}${you}${lead}: $${p.budget} [${p.acquiredCount}/${s.config.aliensPerPlayer}]`;
    };
    this.p1BudgetText
      .setFontSize("13px")
      .setText(leftGroup.map(formatPlayer).join("\n"));
    this.p2BudgetText
      .setFontSize("13px")
      .setText(rightGroup.length ? rightGroup.map(formatPlayer).join("\n") : `ROOM: ${s.roomCode}\n${s.players.length} PLAYERS ACTIVE`);

    this.cardSlot.removeAll(true);
    if (s.auction.currentAlien) {
      const card = new AlienCard(this, {
        x: 0,
        y: 0,
        width: 240,
        height: 290,
        alien: s.auction.currentAlien,
      });
      this.cardSlot.add(card);
    }

    const leader = s.players.find((p) => p.playerId === s.auction.highestBidderId);
    if (s.auction.highestBid > 0 && leader) {
      const isMe = leader.playerId === s.youPlayerId;
      this.bidBanner
        .setColor(isMe ? HEX.OMNITRIX_GREEN : HEX.ENERGY_GLOW)
        .setText(`HIGHEST BID: ${s.auction.highestBid} (${isMe ? "YOU LEAD" : leader.displayName})`);
    } else {
      this.bidBanner.setColor(HEX.MUTED).setText(`STARTING BID: ${s.config.startingBid} (NO BIDS YET)`);
    }

    this.statusText.setColor(HEX.OMNITRIX_GREEN).setText(s.auction.lastRoundStatus || "");
    this.myRosterText.setText(
      `YOUR ACQUIRED (${s.myAcquired.length}/${s.config.aliensPerPlayer}):\n\n` +
        (s.myAcquired.length ? s.myAcquired.map((a, i) => `${i + 1}. ${a.name} (${a.rarity})`).join("\n") : "None yet")
    );

    this.historyText.setText(
      `ROUND BID LOG (${s.auction.currentIndex + 1}/${s.auction.poolSize}):\n\n` +
        (s.auction.bidHistory.length
          ? s.auction.bidHistory.slice(-8).reverse().map((b) => `${b.displayName}: ${b.amount}`).join("\n")
          : "No bids this round")
    );

    // Bid controls
    this.bidBtnsContainer.removeAll(true);
    const me = s.players.find((p) => p.playerId === s.youPlayerId);
    const canBid =
      Boolean(me) &&
      (me?.acquiredCount ?? 0) < s.config.aliensPerPlayer &&
      s.auction.highestBidderId !== s.youPlayerId;
    const minBid = s.auction.highestBid === 0 ? s.config.startingBid : s.auction.highestBid + s.config.minIncrement;

    if (canBid) {
      this.bidBtnsContainer.add(
        makeButton(this, 470, 520, 150, 44, `BID ${minBid}`, () => auctionSocket.placeBid(minBid), true)
      );
      this.bidBtnsContainer.add(
        makeButton(this, 640, 520, 150, 44, `BID ${minBid + 50}`, () => auctionSocket.placeBid(minBid + 50))
      );
      this.bidBtnsContainer.add(
        makeButton(this, 810, 520, 150, 44, `BID ${minBid + 100}`, () => auctionSocket.placeBid(minBid + 100))
      );
    }
    this.bidBtnsContainer.add(
      makeButton(this, 640, 582, 220, 40, "PASS ROUND", () => auctionSocket.passRound())
    );
  }
}
