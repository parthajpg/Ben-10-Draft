import Phaser from "phaser";
import { matchSocket } from "../net/MatchSocket";
import { COLORS, HEX } from "../theme";
import { makeButton } from "../ui/UiHelpers";
import { RoomSnapshot } from "../types";
import { BackgroundFx } from "../vfx/BackgroundFx";

export class LobbyScene extends Phaser.Scene {
  private roomText!: Phaser.GameObjects.Text;
  private p1Text!: Phaser.GameObjects.Text;
  private p2Text!: Phaser.GameObjects.Text;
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

    // Player cards
    this.add.rectangle(390, 320, 420, 180, COLORS.PANEL_BG).setStrokeStyle(2, COLORS.OMNITRIX_GREEN);
    this.add.rectangle(890, 320, 420, 180, COLORS.PANEL_BG).setStrokeStyle(2, COLORS.METALLIC_SHADOW);

    this.p1Text = this.add
      .text(390, 320, "Waiting for Player 1...", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "19px",
        align: "center",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(0.5);

    this.p2Text = this.add
      .text(890, 320, "Waiting for Player 2 to join...", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "19px",
        align: "center",
        color: HEX.MUTED,
      })
      .setOrigin(0.5);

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
    this.roomText.setText(`ROOM CODE: ${room.roomCode}`);
    const p1 = room.players[0];
    const p2 = room.players[1];

    if (p1) {
      this.p1Text.setText(
        `PLAYER 1 (HOST)\n${p1.displayName}\n${p1.connected ? "ONLINE" : "OFFLINE"} • ${p1.ready ? "READY" : "NOT READY"}`
      );
    }
    if (p2) {
      this.p2Text
        .setColor(HEX.PLATINUM_WHITE)
        .setText(
          `PLAYER 2\n${p2.displayName}\n${p2.connected ? "ONLINE" : "OFFLINE"} • ${p2.ready ? "READY" : "NOT READY"}`
        );
    } else {
      this.p2Text.setColor(HEX.MUTED).setText("Waiting for Player 2 to join...");
    }

    const bothReady = Boolean(p1?.ready && p2?.ready);
    this.startBtn.setVisible(room.isOwner && bothReady);
  }

  shutdown(): void {
    this.unsubMsg?.();
    this.unsubErr?.();
  }
}
