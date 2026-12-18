import Phaser from "phaser";
import { api } from "../net/ApiClient";
import { matchSocket } from "../net/MatchSocket";
import { auctionSocket } from "../net/AuctionSocket";
import { clearActiveSession, getActiveSession } from "../net/ActiveSession";
import { COLORS, HEX } from "../theme";
import { drawOmnitrixDial, makeButton } from "../ui/UiHelpers";
import { sound } from "../audio/SoundManager";
import { BackgroundFx } from "../vfx/BackgroundFx";
import { VfxEngine } from "../vfx/VfxEngine";
import { isSupabaseConfigured, signInWithGoogle } from "../net/SupabaseAuth";
import { openStory3DTest } from "../story3d/Story3DTest";

export class MenuScene extends Phaser.Scene {
  private statusText!: Phaser.GameObjects.Text;

  constructor() {
    super("MenuScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.ALIEN_BLACK);
    BackgroundFx.attach(this, COLORS.OMNITRIX_GREEN);

    if (!sound.reducedMotion) {
      VfxEngine.ensureTextures(this);
      const heroParticles = this.add.particles(0, 0, "vfx_spark_dot", {
        x: { min: 30, max: 1250 },
        y: { min: 700, max: 735 },
        speedY: { min: -75, max: -32 },
        speedX: { min: -12, max: 12 },
        scale: { start: 0.36, end: 0.06 },
        alpha: { start: 0.55, end: 0 },
        lifespan: { min: 6500, max: 11000 },
        frequency: 85,
        tint: [COLORS.OMNITRIX_GREEN, COLORS.ENERGY_GLOW],
        blendMode: Phaser.BlendModes.ADD,
      });
      heroParticles.setDepth(-16);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        if (heroParticles.scene) heroParticles.destroy();
      });
    }

    const pulseRing = this.add.circle(640, 175, 96, COLORS.OMNITRIX_GREEN, 0.08);
    pulseRing.setStrokeStyle(2, COLORS.ENERGY_GLOW, 0.45);
    if (!sound.reducedMotion) {
      this.tweens.add({
        targets: pulseRing,
        scaleX: { from: 0.95, to: 1.15 },
        scaleY: { from: 0.95, to: 1.15 },
        alpha: { from: 0.4, to: 0.08 },
        duration: 1600,
        yoyo: true,
        repeat: -1,
      });
    }

    drawOmnitrixDial(this, 640, 175, 86);
    if (this.textures.exists("vfx_omnitrix_ring")) {
      const ring3d = this.add.image(640, 175, "vfx_omnitrix_ring");
      ring3d.setDisplaySize(210, 210);
      if (!sound.reducedMotion) {
        this.tweens.add({ targets: ring3d, angle: -360, duration: 24000, repeat: -1, ease: "Linear" });
      }
    }
    VfxEngine.emitShockwave(this, 640, 175, COLORS.OMNITRIX_GREEN, 180);

    this.add
      .text(640, 292, "BEN 10: ALIEN DRAFT BATTLE", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "36px",
        fontStyle: "bold",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(0.5);

    this.add
      .text(640, 328, "2–8 PLAYER CATEGORY DRAFT ARENA", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "14px",
        color: HEX.OMNITRIX_GREEN,
        letterSpacing: 3,
      })
      .setOrigin(0.5);

    this.statusText = this.add
      .text(640, 675, "", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "15px",
        color: HEX.ENERGY_GLOW,
      })
      .setOrigin(0.5);

    makeButton(this, 475, 390, 290, 48, "CREATE ROOM (PLAY ONLINE)", () => this.handleCreateRoom(), true);
    makeButton(this, 475, 450, 290, 44, "JOIN ROOM BY CODE", () => this.handleJoinPrompt());
    makeButton(this, 805, 390, 290, 48, "AUCTION MODE (CREATE)", () => this.handleCreateAuctionRoom(), true);
    makeButton(this, 805, 450, 290, 44, "JOIN AUCTION ROOM", () => this.handleJoinAuctionPrompt());
    makeButton(this, 485, 512, 145, 42, "COLLECTION", () => this.scene.start("CollectionScene"));
    makeButton(this, 640, 512, 145, 42, "HISTORY", () => this.scene.start("HistoryScene"));
    makeButton(this, 795, 512, 145, 42, "HOW TO PLAY", () => this.scene.start("HowToPlayScene"));
    makeButton(this, 640, 570, 300, 40, "SETTINGS", () => this.scene.start("SettingsScene"));
    makeButton(this, 475, 622, 290, 42, "OMNITRIX CLASH (3/4 TEST)", () => this.scene.start("ClashTestScene"), true);
    makeButton(this, 805, 622, 290, 42, "CHAPTER 1: CRASH CRATER (3D)", () => openStory3DTest(), true);

    // Omnitrix / Clash Royale style Profile Icon + Banner (top-right)
    const profileBox = this.add
      .rectangle(1080, 48, 360, 58, COLORS.PANEL_BG, 0.94)
      .setStrokeStyle(2, COLORS.OMNITRIX_GREEN)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => this.scene.start("ProfileScene"));
    const avatarCircle = this.add
      .circle(934, 48, 20, 0x1d4ed8, 1)
      .setStrokeStyle(2, 0xfbbf24)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => this.scene.start("ProfileScene"));
    const avatarLvl = this.add
      .text(934, 48, "1", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "15px",
        fontStyle: "bold",
        color: "#ffffff",
      })
      .setOrigin(0.5);
    const profileText = this.add
      .text(1100, 48, "LOADING HERO PROFILE...", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "12px",
        fontStyle: "bold",
        color: HEX.PLATINUM_WHITE,
        align: "center",
      })
      .setOrigin(0.5);
    void profileBox;
    void avatarCircle;

    api
      .syncPlayerSession()
      .then((p) => {
        if (!this.scene.isActive()) return;
        avatarLvl.setText(`${p.level ?? 1}`);
        profileText.setText(
          `${p.displayName}  •  🏆 ${p.trophies ?? 0}\n🪙 ${p.coins} COINS  |  ${p.wins}W-${p.losses}L  (PROFILE →)`
        );
        if (p.guest && isSupabaseConfigured()) {
          makeButton(this, 1080, 102, 220, 32, "SIGN IN WITH GOOGLE", () => {
            signInWithGoogle().catch((e) => this.statusText.setColor(HEX.DANGER).setText((e as Error).message));
          }, true);
        }
      })
      .catch(() => {
        if (this.scene.isActive()) profileText.setText("PROFILE (CLICK TO VIEW)");
      });

    // Auto-join if ?room=CODE or ?auction=CODE is present in URL
    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get("room");
    const auctionCode = params.get("auction");
    if (auctionCode) {
      this.handleJoinAuctionCode(auctionCode);
    } else if (inviteCode) {
      this.handleJoinCode(inviteCode);
    } else {
      this.tryResumeActiveSession();
    }
  }

  private tryResumeActiveSession(): void {
    const active = getActiveSession();
    if (!active) return;
    this.statusText.setColor(HEX.ENERGY_GLOW).setText(`Reconnecting to ${active.mode} room ${active.roomCode}...`);

    if (active.mode === "DRAFT") {
      let handled = false;
      const offMsg = matchSocket.onMessage((msg) => {
        if (handled || !this.scene.isActive()) return;
        const room = matchSocket.latestRoom;
        if (!room || msg.type !== "ROOM_UPDATED") return;
        handled = true;
        offMsg();
        offErr();
        if (room.state === "LOBBY") this.scene.start("LobbyScene");
        else if (room.state === "DRAFTING" || room.state === "LOCKED") this.scene.start("DraftScene");
        else if (room.state === "REVEALING") this.scene.start("BattleRevealScene");
        else this.scene.start("ResultsScene");
      });
      const offErr = matchSocket.onError(() => {
        if (handled) return;
        handled = true;
        offMsg();
        offErr();
        clearActiveSession();
        matchSocket.disconnect();
        if (this.scene.isActive()) {
          this.statusText.setColor(HEX.MUTED).setText("Previous room expired.");
        }
      });
      matchSocket.connect(active.roomCode, active.playerId, active.playerToken);
    } else {
      let handled = false;
      const offMsg = auctionSocket.onMessage((msg) => {
        if (handled || !this.scene.isActive()) return;
        const snap = auctionSocket.latest;
        if (!snap || msg.type !== "AUCTION_ROOM_UPDATED") return;
        handled = true;
        offMsg();
        offErr();
        if (snap.state === "WAITING_FOR_PLAYERS" || snap.state === "AUCTION_READY") {
          this.scene.start("AuctionLobbyScene");
        } else if (snap.state === "AUCTION_ACTIVE" || snap.state === "AUCTION_COMPLETED") {
          this.scene.start("AuctionArenaScene");
        } else if (snap.state === "LINEUP_PLACEMENT" || snap.state === "LINEUPS_LOCKED") {
          this.scene.start("AuctionPlacementScene");
        } else {
          this.scene.start("AuctionBattleScene");
        }
      });
      const offErr = auctionSocket.onError(() => {
        if (handled) return;
        handled = true;
        offMsg();
        offErr();
        clearActiveSession();
        auctionSocket.disconnect();
        if (this.scene.isActive()) {
          this.statusText.setColor(HEX.MUTED).setText("Previous auction room expired.");
        }
      });
      auctionSocket.connect(active.roomCode, active.playerId, active.playerToken);
    }
  }

  private async handleCreateRoom(): Promise<void> {
    const name = window.prompt("Enter your display name:", "Ben Tennyson")?.trim() || "Ben Tennyson";
    const maxRaw = window.prompt("Max players (2 to 8):", "8")?.trim() || "8";
    const parsed = Number.parseInt(maxRaw, 10);
    const maxPlayers = Number.isFinite(parsed) ? Math.max(2, Math.min(8, parsed)) : 8;
    this.statusText.setText("Creating room...");
    try {
      const res = await api.createRoom(name, 30, maxPlayers);
      matchSocket.connect(res.roomCode, res.playerId, res.playerToken);
      this.scene.start("LobbyScene");
    } catch (e) {
      this.statusText.setColor(HEX.DANGER).setText(`Failed: ${(e as Error).message}`);
    }
  }

  private handleJoinPrompt(): void {
    const code = window.prompt("Enter 8-character Room Code:")?.trim();
    if (!code) return;
    this.handleJoinCode(code);
  }

  private async handleJoinCode(code: string): Promise<void> {
    sound.unlock();
    const name = window.prompt("Enter your display name:", "Kevin Levin")?.trim() || "Kevin Levin";
    this.statusText.setColor(HEX.ENERGY_GLOW).setText(`Joining room ${code.toUpperCase()}...`);
    try {
      const res = await api.joinRoom(code, name);
      matchSocket.connect(res.roomCode, res.playerId, res.playerToken);
      this.scene.start("LobbyScene");
    } catch (e) {
      this.statusText.setColor(HEX.DANGER).setText(`Join failed: ${(e as Error).message}`);
    }
  }

  private async handleCreateAuctionRoom(): Promise<void> {
    sound.unlock();
    const name = window.prompt("Enter your display name:", "Ben Tennyson")?.trim() || "Ben Tennyson";
    const maxRaw = window.prompt("Max players (2 to 8):", "8")?.trim() || "8";
    const parsed = Number.parseInt(maxRaw, 10);
    const maxPlayers = Number.isFinite(parsed) ? Math.max(2, Math.min(8, parsed)) : 8;
    this.statusText.setColor(HEX.ENERGY_GLOW).setText("Creating Auction room...");
    try {
      const res = await api.createAuctionRoom(name, maxPlayers);
      auctionSocket.connect(res.roomCode, res.playerId, res.playerToken);
      this.scene.start("AuctionLobbyScene");
    } catch (e) {
      this.statusText.setColor(HEX.DANGER).setText(`Auction failed: ${(e as Error).message}`);
    }
  }

  private handleJoinAuctionPrompt(): void {
    const code = window.prompt("Enter 8-character Auction Room Code:")?.trim();
    if (!code) return;
    this.handleJoinAuctionCode(code);
  }

  private async handleJoinAuctionCode(code: string): Promise<void> {
    sound.unlock();
    const name = window.prompt("Enter your display name:", "Kevin Levin")?.trim() || "Kevin Levin";
    this.statusText.setColor(HEX.ENERGY_GLOW).setText(`Joining auction ${code.toUpperCase()}...`);
    try {
      const res = await api.joinAuctionRoom(code, name);
      auctionSocket.connect(res.roomCode, res.playerId, res.playerToken);
      this.scene.start("AuctionLobbyScene");
    } catch (e) {
      this.statusText.setColor(HEX.DANGER).setText(`Join auction failed: ${(e as Error).message}`);
    }
  }
}
