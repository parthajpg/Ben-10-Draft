import Phaser from "phaser";
import { matchSocket } from "../net/MatchSocket";
import { clearActiveSession } from "../net/ActiveSession";
import { COLORS, HEX } from "../theme";
import { makeButton } from "../ui/UiHelpers";
import { RoomSnapshot } from "../types";
import { BackgroundFx } from "../vfx/BackgroundFx";

export class LobbyScene extends Phaser.Scene {
  private roomText!: Phaser.GameObjects.Text;
  private playersContainer!: Phaser.GameObjects.Container;
  private infoText!: Phaser.GameObjects.Text;
  private startBtn!: Phaser.GameObjects.Container;
  private unsubMsg?: () => void;
  private unsubErr?: () => void;
  private myReady = false;

  constructor() {
    super("LobbyScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.ALIEN_BLACK);
    BackgroundFx.attach(this, COLORS.OMNITRIX_GREEN);
    this.myReady = false;

    this.add
      .text(640, 60, "MATCH LOBBY", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "32px",
        fontStyle: "bold",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(0.5);

    this.roomText = this.add
      .text(640, 118, `ROOM CODE: ${matchSocket.roomCode}`, {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "24px",
        fontStyle: "bold",
        color: HEX.ENERGY_GLOW,
      })
      .setOrigin(0.5);

    makeButton(this, 640, 170, 260, 40, "COPY INVITE LINK", () => {
      const url = `${window.location.origin}/?room=${matchSocket.roomCode}`;
      navigator.clipboard?.writeText(url).catch(() => {});
      this.infoText.setColor(HEX.OMNITRIX_GREEN).setText(`Copied: ${url}`);
    });

    this.playersContainer = this.add.container(0, 0);

    makeButton(this, 480, 480, 240, 48, "TOGGLE READY", () => {
      this.myReady = !this.myReady;
      matchSocket.setReady(this.myReady);
    });

    this.startBtn = makeButton(
      this,
      800,
      480,
      240,
      48,
      "START MATCH",
      () => matchSocket.startMatch(),
      true
    );
    this.startBtn.setVisible(false);

    makeButton(this, 640, 560, 200, 40, "LEAVE LOBBY", () => {
      clearActiveSession();
      matchSocket.disconnect();
      this.scene.start("MenuScene");
    });

    this.infoText = this.add
      .text(640, 640, "Share the room code or invite link with a friend.", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "15px",
        color: HEX.MUTED,
      })
      .setOrigin(0.5);

    this.unsubMsg = matchSocket.onMessage((msg) => {
      if (!this.scene.isActive()) return;
      const room = matchSocket.latestRoom;
      if (!room) return;
      if (msg.type === "MATCH_STARTED" || room.state === "DRAFTING") {
        this.scene.start("DraftScene");
        return;
      }
      this.renderRoom(room);
    });

    this.unsubErr = matchSocket.onError((err) => {
      if (!this.scene.isActive()) return;
      this.infoText.setColor(HEX.DANGER).setText(err);
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubMsg?.();
      this.unsubErr?.();
      this.unsubMsg = undefined;
      this.unsubErr = undefined;
    });

    if (matchSocket.latestRoom) {
      this.renderRoom(matchSocket.latestRoom);
    }
  }

  private renderRoom(room: RoomSnapshot): void {
    const maxP = room.maxPlayers ?? 8;
    this.roomText.setText(`ROOM CODE: ${room.roomCode}  •  PLAYERS (${room.players.length}/${maxP})`);
    this.playersContainer.removeAll(true);

    const cols = 4;
    const cardW = 260;
    const cardH = 96;
    const gapX = 20;
    const gapY = 16;
    const startX = 640 - ((cols - 1) * (cardW + gapX)) / 2;
    const startY = 270;

    for (let i = 0; i < maxP; i++) {
      const p = room.players[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = startX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);

      const border = p
        ? p.ready
          ? COLORS.OMNITRIX_GREEN
          : COLORS.ENERGY_GLOW
        : COLORS.METALLIC_SHADOW;
      const box = this.add.rectangle(x, y, cardW, cardH, COLORS.PANEL_BG, 0.92).setStrokeStyle(2, border);
      const label = p
        ? `PLAYER ${i + 1}${i === 0 ? " (HOST)" : ""}\n${p.displayName}\n${p.connected ? "ONLINE" : "OFFLINE"} • ${p.ready ? "READY" : "NOT READY"}`
        : `SLOT ${i + 1}\nWaiting for player...`;
      const txt = this.add
        .text(x, y, label, {
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "14px",
          align: "center",
          color: p ? HEX.PLATINUM_WHITE : HEX.MUTED,
        })
        .setOrigin(0.5);
      this.playersContainer.add([box, txt]);
    }

    const allReady = room.players.length >= 2 && room.players.every((p) => p.ready);
    this.startBtn.setVisible(room.isOwner && allReady);
  }

  shutdown(): void {
    this.unsubMsg?.();
    this.unsubErr?.();
  }
}
