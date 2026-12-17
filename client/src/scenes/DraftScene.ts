import Phaser from "phaser";
import { sound } from "../audio/SoundManager";
import { matchSocket } from "../net/MatchSocket";
import { COLORS, HEX, RARITY_COLOR, RARITY_HEX } from "../theme";
import { AlienDto, CATEGORIES, Category, RoomSnapshot } from "../types";
import { makeButton } from "../ui/UiHelpers";
import { AlienCard } from "../ui/AlienCard";
import { BackgroundFx } from "../vfx/BackgroundFx";
import { VfxEngine } from "../vfx/VfxEngine";

export class DraftScene extends Phaser.Scene {
  private turnBanner!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private oppCountText!: Phaser.GameObjects.Text;
  private errorText!: Phaser.GameObjects.Text;
  private poolContainer!: Phaser.GameObjects.Container;
  private slotsContainer!: Phaser.GameObjects.Container;
  private lockBtn!: Phaser.GameObjects.Container;

  private selectedAlienId: string | null = null;
  private deadlineEpochMs: number | null = null;
  private unsubMsg?: () => void;
  private unsubErr?: () => void;

  constructor() {
    super("DraftScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.ALIEN_BLACK);
    BackgroundFx.attach(this, COLORS.OMNITRIX_GREEN);
    this.selectedAlienId = null;

    this.add.rectangle(640, 38, 1280, 76, COLORS.PANEL_BG).setStrokeStyle(1, COLORS.METALLIC_SHADOW);

    this.turnBanner = this.add.text(32, 24, "DRAFT ARENA", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "24px",
      fontStyle: "bold",
      color: HEX.OMNITRIX_GREEN,
    });

    this.timerText = this.add
      .text(640, 38, "TIME: --s", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "20px",
        fontStyle: "bold",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(0.5);

    this.oppCountText = this.add
      .text(1248, 26, "OPPONENT SLOTS: 0/6 (HIDDEN)", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "15px",
        color: HEX.MUTED,
      })
      .setOrigin(1, 0);

    this.add.text(36, 92, "SHARED ALIEN POOL — CLICK AN ALIEN, THEN A CATEGORY SLOT", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "13px",
      fontStyle: "bold",
      color: HEX.MUTED,
    });

    this.add.text(850, 92, "YOUR 6 BATTLE CATEGORIES", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "13px",
      fontStyle: "bold",
      color: HEX.MUTED,
    });

    this.poolContainer = this.add.container(0, 0);
    this.slotsContainer = this.add.container(0, 0);

    this.lockBtn = makeButton(
      this,
      1045,
      648,
      360,
      46,
      "LOCK LINEUP FOR BATTLE",
      () => {
        sound.playLock();
        matchSocket.lockLineup();
      },
      true
    );
    this.lockBtn.setVisible(false);

    this.errorText = this.add.text(36, 682, "", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "14px",
      color: HEX.DANGER,
    });

    this.unsubMsg = matchSocket.onMessage((msg) => {
      if (!this.scene.isActive()) return;
      const room = matchSocket.latestRoom;
      if (!room) return;
      if (msg.type === "BATTLE_STARTED" || room.state === "COMPLETED" || room.state === "BATTLE_REVEAL") {
        this.scene.start("BattleRevealScene");
        return;
      }
      this.renderRoom(room);
    });

    this.unsubErr = matchSocket.onError((err) => {
      if (!this.scene.isActive()) return;
      this.errorText.setText(err);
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

  update(): void {
    if (this.deadlineEpochMs) {
      const rem = Math.max(0, Math.ceil((this.deadlineEpochMs - Date.now()) / 1000));
      this.timerText.setText(`TIME: ${rem}s`).setColor(rem <= 7 ? HEX.DANGER : HEX.PLATINUM_WHITE);
    } else {
      this.timerText.setText("LINEUP PHASE").setColor(HEX.ENERGY_GLOW);
    }
  }

  private renderRoom(room: RoomSnapshot): void {
    const draft = room.draft;
    if (!draft) return;

    this.deadlineEpochMs = draft.turnDeadlineEpochMs;
    const isMyTurn = draft.currentTurnPlayerId === room.youPlayerId;
    const totalPicks = Math.max(12, room.players.length * 6);
    const activePlayerName =
      room.players.find((p) => p.playerId === draft.currentTurnPlayerId)?.displayName ?? "OPPONENT";

    if (draft.draftComplete) {
      this.turnBanner
        .setColor(HEX.ENERGY_GLOW)
        .setText(draft.myLocked ? "LINEUP LOCKED — WAITING FOR PLAYERS" : "DRAFT COMPLETE — LOCK YOUR LINEUP!");
      this.lockBtn.setVisible(!draft.myLocked);
    } else if (isMyTurn) {
      this.turnBanner
        .setColor(HEX.ENERGY_GLOW)
        .setText(`YOUR TURN (PICK ${draft.turnNumber}/${totalPicks})`);
      this.lockBtn.setVisible(false);
    } else {
      this.turnBanner
        .setColor(HEX.MUTED)
        .setText(`${activePlayerName.toUpperCase()}'S TURN (PICK ${draft.turnNumber}/${totalPicks})`);
      this.lockBtn.setVisible(false);
    }

    this.oppCountText.setText(
      `PLAYERS: ${room.players.length}  |  OPPONENT MAX SLOTS: ${draft.opponentFilledCount}/6 (HIDDEN)`
    );
    this.errorText.setText("");

    this.renderPool(draft.pool, draft.alienOwners, room, isMyTurn && !draft.draftComplete);
    this.renderSlots(draft.pool, draft.myPlacements, isMyTurn && !draft.draftComplete);
  }

  private renderPool(
    pool: AlienDto[],
    owners: Record<string, string>,
    room: RoomSnapshot,
    canPick: boolean
  ): void {
    this.poolContainer.removeAll(true);

    const cols = pool.length <= 12 ? 4 : pool.length <= 24 ? 6 : 8;
    const rows = Math.max(1, Math.ceil(pool.length / cols));
    const gapX = cols <= 4 ? 14 : 8;
    const gapY = rows <= 3 ? 14 : 8;
    const availW = 790;
    const availH = 545;
    const cardW = Math.floor((availW - gapX * (cols - 1)) / cols);
    const cardH = Math.min(166, Math.floor((availH - gapY * (rows - 1)) / rows));
    const startX = 36 + cardW / 2;
    const startY = 120 + cardH / 2;

    pool.forEach((alien, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = startX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);

      const ownerId = owners[alien.id];
      const drafted = Boolean(ownerId);
      const isSelected = this.selectedAlienId === alien.id && !drafted;
      const ownerTag: "YOU" | "OPP" | undefined = drafted
        ? ownerId === room.youPlayerId
          ? "YOU"
          : "OPP"
        : undefined;

      const card = new AlienCard(this, {
        x,
        y,
        width: cardW,
        height: cardH,
        alien,
        selected: isSelected,
        drafted,
        ownerTag,
        interactive: canPick && !drafted,
        onClick: () => {
          this.selectedAlienId = alien.id;
          if (matchSocket.latestRoom) this.renderRoom(matchSocket.latestRoom);
        },
      });

      this.poolContainer.add(card);
    });
  }

  private renderSlots(
    pool: AlienDto[],
    placements: Partial<Record<Category, string>>,
    canPlace: boolean
  ): void {
    this.slotsContainer.removeAll(true);

    const byId = new Map(pool.map((a) => [a.id, a]));
    const startX = 1045;
    const startY = 155;
    const slotW = 390;
    const slotH = 72;
    const gap = 12;

    CATEGORIES.forEach((cat, idx) => {
      const y = startY + idx * (slotH + gap);
      const placedId = placements[cat.key];
      const alien = placedId ? byId.get(placedId) : undefined;

      const slot = this.add.container(startX, y);
      const activeTarget = !alien && canPlace && Boolean(this.selectedAlienId);

      const bg = this.add.rectangle(
        0,
        0,
        slotW,
        slotH,
        alien ? 0x1d2b1a : COLORS.PANEL_BG
      );
      bg.setStrokeStyle(2, activeTarget ? COLORS.ENERGY_GLOW : alien ? COLORS.OMNITRIX_GREEN : COLORS.METALLIC_SHADOW);

      const catText = this.add.text(-slotW / 2 + 16, -18, cat.label.toUpperCase(), {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "13px",
        fontStyle: "bold",
        color: HEX.OMNITRIX_GREEN,
      });

      const valText = this.add.text(
        -slotW / 2 + 16,
        6,
        alien ? `${alien.name} (${alien.rarity}) — Score: ${alien.stats[cat.key]}` : activeTarget ? "Click to assign selected alien" : "Empty Slot",
        {
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "15px",
          color: alien ? HEX.PLATINUM_WHITE : activeTarget ? HEX.ENERGY_GLOW : HEX.MUTED,
        }
      );

      slot.add([bg, catText, valText]);

      if (!alien && canPlace && this.selectedAlienId) {
        slot.setSize(slotW, slotH);
        slot.setInteractive({ useHandCursor: true });
        slot.on("pointerdown", () => {
          if (!this.selectedAlienId) return;
          sound.playPlace();
          VfxEngine.emitShockwave(this, startX, y, COLORS.ENERGY_GLOW, 95);
          VfxEngine.emitBurst(this, startX, y, COLORS.OMNITRIX_GREEN, 12, 160);
          const chosen = this.selectedAlienId;
          this.selectedAlienId = null;
          matchSocket.selectAndPlace(chosen, cat.key);
        });
      }

      this.slotsContainer.add(slot);
    });
  }

  shutdown(): void {
    this.unsubMsg?.();
    this.unsubErr?.();
  }
}
