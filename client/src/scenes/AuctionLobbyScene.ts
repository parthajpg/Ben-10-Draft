import Phaser from "phaser";
import { auctionSocket, AuctionSnapshot } from "../net/AuctionSocket";
import { clearActiveSession } from "../net/ActiveSession";
import { COLORS, HEX } from "../theme";
import { makeButton } from "../ui/UiHelpers";
import { BackgroundFx } from "../vfx/BackgroundFx";

export class AuctionLobbyScene extends Phaser.Scene {
  private roomText!: Phaser.GameObjects.Text;
  private rulesText!: Phaser.GameObjects.Text;
  private playersContainer!: Phaser.GameObjects.Container;
  private infoText!: Phaser.GameObjects.Text;
  private startBtn!: Phaser.GameObjects.Container;
  private unsubMsg?: () => void;
  private unsubErr?: () => void;
  private myReady = false;

  constructor() {
    super("AuctionLobbyScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.ALIEN_BLACK);
    BackgroundFx.attach(this, COLORS.ENERGY_GLOW);
    this.myReady = false;

    this.add
      .text(640, 56, "AUCTION MODE LOBBY", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "32px",
        fontStyle: "bold",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(0.5);

    this.roomText = this.add
      .text(640, 108, `ROOM CODE: ${auctionSocket.roomCode}`, {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "24px",
        fontStyle: "bold",
        color: HEX.ENERGY_GLOW,
      })
      .setOrigin(0.5);

    this.rulesText = this.add
      .text(640, 142, "Win 5 aliens via live bidding, place in S1–S5, AI Canon Judge decides!", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "14px",
        color: HEX.MUTED,
      })
      .setOrigin(0.5);

    makeButton(this, 640, 188, 260, 40, "COPY AUCTION INVITE LINK", () => {
      const url = `${window.location.origin}/?auction=${auctionSocket.roomCode}`;
      navigator.clipboard?.writeText(url).catch(() => {});
      this.infoText.setColor(HEX.OMNITRIX_GREEN).setText(`Copied: ${url}`);
    });

    this.playersContainer = this.add.container(0, 0);

    makeButton(this, 480, 495, 240, 48, "TOGGLE READY", () => {
      this.myReady = !this.myReady;
      auctionSocket.setReady(this.myReady);
    });

    this.startBtn = makeButton(this, 800, 495, 240, 48, "START AUCTION", () => auctionSocket.startAuction(), true);
    this.startBtn.setVisible(false);

    makeButton(this, 640, 575, 200, 40, "LEAVE LOBBY", () => {
      clearActiveSession();
      auctionSocket.disconnect();
      this.scene.start("MenuScene");
    });

    this.infoText = this.add
      .text(640, 650, "Share the auction room code or invite link with a friend.", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "15px",
        color: HEX.MUTED,
      })
      .setOrigin(0.5);

    this.unsubMsg = auctionSocket.onMessage((msg) => {
      if (!this.scene.isActive()) return;
      const snap = auctionSocket.latest;
      if (!snap) return;
      if (msg.type === "AUCTION_STARTED" || snap.state === "AUCTION_ACTIVE") {
        this.scene.start("AuctionArenaScene");
        return;
      }
      this.renderSnap(snap);
    });

    this.unsubErr = auctionSocket.onError((err) => {
      if (!this.scene.isActive()) return;
      this.infoText.setColor(HEX.DANGER).setText(err);
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubMsg?.();
      this.unsubErr?.();
    });

    if (auctionSocket.latest) this.renderSnap(auctionSocket.latest);
  }

  private renderSnap(s: AuctionSnapshot): void {
    const maxP = s.maxPlayers ?? 8;
    this.roomText.setText(`ROOM CODE: ${s.roomCode}  (${s.players.length}/${maxP} PLAYERS)`);
    this.rulesText.setText(
      `Budget: ${s.config.startingBudget} • Start Bid: ${s.config.startingBid} • Min Inc: +${s.config.minIncrement} • Target: ${s.config.aliensPerPlayer} Aliens`
    );

    this.playersContainer.removeAll(true);
    const cols = 4;
    const cardW = 240;
    const cardH = 96;
    const startX = 245;
    const gapX = 263;
    const startY = 290;
    const gapY = 112;

    for (let i = 0; i < maxP; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = startX + col * gapX;
      const cy = startY + row * gapY;
      const p = s.players[i];
      const box = this.add
        .rectangle(cx, cy, cardW, cardH, COLORS.PANEL_BG, p ? 0.95 : 0.45)
        .setStrokeStyle(2, p?.ready ? COLORS.OMNITRIX_GREEN : COLORS.METALLIC_SHADOW);

      const label = p
        ? `${i === 0 ? "HOST • " : ""}${p.displayName}\nBudget: ${p.budget} • ${p.ready ? "READY" : "WAITING"}`
        : `SLOT ${i + 1}\nOpen Seat`;
      const txt = this.add
        .text(cx, cy, label, {
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "14px",
          align: "center",
          color: p ? (p.ready ? HEX.ENERGY_GLOW : HEX.PLATINUM_WHITE) : HEX.MUTED,
        })
        .setOrigin(0.5);
      this.playersContainer.add([box, txt]);
    }

    const allReady = s.players.length >= 2 && s.players.every((p) => p.ready);
    this.startBtn.setVisible(s.isOwner && allReady);
  }
}
