import Phaser from "phaser";
import { auctionSocket, AuctionSlotKey, AuctionSnapshot } from "../net/AuctionSocket";
import { AlienDto } from "../types";
import { COLORS, HEX } from "../theme";
import { AlienCard } from "../ui/AlienCard";
import { makeButton } from "../ui/UiHelpers";
import { BackgroundFx } from "../vfx/BackgroundFx";
import { VfxEngine } from "../vfx/VfxEngine";

const SLOTS: AuctionSlotKey[] = ["S1", "S2", "S3", "S4", "S5"];

export class AuctionPlacementScene extends Phaser.Scene {
  private statusText!: Phaser.GameObjects.Text;
  private opponentStatusText!: Phaser.GameObjects.Text;
  private slotsContainer!: Phaser.GameObjects.Container;
  private poolContainer!: Phaser.GameObjects.Container;
  private lockBtnContainer!: Phaser.GameObjects.Container;
  private selectedAlienId: string | null = null;
  private slotZones: Array<{ slot: AuctionSlotKey; x: number; y: number; w: number; h: number }> = [];
  private unsubMsg?: () => void;
  private unsubErr?: () => void;

  constructor() {
    super("AuctionPlacementScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.ALIEN_BLACK);
    BackgroundFx.attach(this, COLORS.OMNITRIX_GREEN);

    this.add.rectangle(640, 38, 1280, 76, COLORS.PANEL_BG).setStrokeStyle(1, COLORS.METALLIC_SHADOW);
    this.add.text(32, 18, "AUCTION LINEUP PLACEMENT", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "24px",
      fontStyle: "bold",
      color: HEX.OMNITRIX_GREEN,
    });
    this.add.text(32, 46, "Drag or click your 5 acquired aliens into Battle Slots S1–S5", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "13px",
      color: HEX.MUTED,
    });

    this.opponentStatusText = this.add
      .text(1248, 38, "", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "14px",
        fontStyle: "bold",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(1, 0.5);

    this.slotsContainer = this.add.container(0, 0);
    this.poolContainer = this.add.container(0, 0);
    this.lockBtnContainer = this.add.container(0, 0);

    this.statusText = this.add
      .text(640, 688, "", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "15px",
        color: HEX.ENERGY_GLOW,
      })
      .setOrigin(0.5);

    this.unsubMsg = auctionSocket.onMessage(() => {
      if (!this.scene.isActive()) return;
      if (auctionSocket.latest) this.renderSnapshot(auctionSocket.latest);
    });

    this.unsubErr = auctionSocket.onError((msg) => {
      if (!this.scene.isActive()) return;
      this.statusText.setColor(HEX.DANGER).setText(msg);
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubMsg?.();
      this.unsubErr?.();
    });

    if (auctionSocket.latest) {
      this.renderSnapshot(auctionSocket.latest);
    }
  }

  private renderSnapshot(snap: AuctionSnapshot): void {
    if (
      snap.state === "BATTLE_JUDGING" ||
      snap.state === "RESULTS_READY" ||
      snap.state === "MATCH_COMPLETED"
    ) {
      this.scene.start("AuctionBattleScene");
      return;
    }

    this.opponentStatusText
      .setText(snap.opponentLocked ? "OPPONENT: LINEUP LOCKED" : "OPPONENT: ARRANGING SLOTS...")
      .setColor(snap.opponentLocked ? HEX.ENERGY_GLOW : HEX.MUTED);

    const alienById = new Map<string, AlienDto>();
    for (const a of snap.myAcquired || []) {
      alienById.set(a.id, a);
    }

    this.slotsContainer.removeAll(true);
    this.slotZones = [];

    const startX = 160;
    const gap = 240;

    SLOTS.forEach((slot, idx) => {
      const cx = startX + idx * gap;
      const cy = 220;
      const w = 196;
      const h = 236;
      this.slotZones.push({ slot, x: cx, y: cy, w, h });

      const assignedId = snap.myPlacements?.[slot];
      const assignedAlien = assignedId ? alienById.get(assignedId) : undefined;

      const box = this.add
        .rectangle(cx, cy, w, h, COLORS.PANEL_BG, 0.92)
        .setStrokeStyle(2, assignedAlien ? COLORS.OMNITRIX_GREEN : COLORS.METALLIC_SHADOW);
      const label = this.add
        .text(cx, cy - h / 2 + 16, `SLOT ${slot}`, {
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "14px",
          fontStyle: "bold",
          color: assignedAlien ? HEX.OMNITRIX_GREEN : HEX.MUTED,
        })
        .setOrigin(0.5);

      this.slotsContainer.add([box, label]);

      if (assignedAlien) {
        const card = new AlienCard(this, {
          x: cx,
          y: cy + 12,
          width: 164,
          height: 186,
          alien: assignedAlien,
          interactive: !snap.myLocked,
          onClick: () => {
            if (snap.myLocked) return;
            if (this.selectedAlienId && this.selectedAlienId !== assignedAlien.id) {
              auctionSocket.placeSlot(slot, this.selectedAlienId);
              this.selectedAlienId = null;
            } else {
              this.selectedAlienId = this.selectedAlienId === assignedAlien.id ? null : assignedAlien.id;
              this.renderSnapshot(snap);
            }
          },
        });
        this.slotsContainer.add(card);
      } else {
        const hint = this.add
          .text(cx, cy + 12, snap.myLocked ? "EMPTY" : "CLICK OR DROP\nALIEN HERE", {
            fontFamily: "Segoe UI, sans-serif",
            fontSize: "13px",
            color: HEX.MUTED,
            align: "center",
          })
          .setOrigin(0.5);
        this.slotsContainer.add(hint);

        if (!snap.myLocked) {
          const hitZone = this.add
            .zone(cx, cy, w, h)
            .setInteractive({ useHandCursor: true })
            .on("pointerdown", () => {
              if (this.selectedAlienId) {
                const chosen = this.selectedAlienId;
                this.selectedAlienId = null;
                auctionSocket.placeSlot(slot, chosen);
                VfxEngine.emitBurst(this, cx, cy, COLORS.OMNITRIX_GREEN, 10);
              } else {
                this.statusText.setColor(HEX.MUTED).setText("Select an alien below first, or drag it onto a slot.");
              }
            });
          this.slotsContainer.add(hitZone);
        }
      }
    });

    // Acquired pool row
    this.poolContainer.removeAll(true);
    const poolTitle = this.add
      .text(640, 368, "YOUR ACQUIRED ALIENS (DRAG TO SLOT OR CLICK TO SELECT)", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "13px",
        fontStyle: "bold",
        color: HEX.PLATINUM_WHITE,
        letterSpacing: 1.5,
      })
      .setOrigin(0.5);
    this.poolContainer.add(poolTitle);

    const placedIds = new Set(Object.values(snap.myPlacements || {}));
    const acquired = snap.myAcquired || [];

    acquired.forEach((alien, idx) => {
      const cx = startX + idx * gap;
      const cy = 492;
      const isPlaced = placedIds.has(alien.id);
      const isSelected = this.selectedAlienId === alien.id;

      const card = new AlienCard(this, {
        x: cx,
        y: cy,
        width: 168,
        height: 196,
        alien,
        selected: isSelected,
        interactive: !snap.myLocked,
        onClick: () => {
          if (snap.myLocked) return;
          this.selectedAlienId = isSelected ? null : alien.id;
          queueMicrotask(() => {
            if (this.scene.isActive()) this.renderSnapshot(snap);
          });
        },
      });
      if (isPlaced) {
        card.setAlpha(0.55);
      }

      if (!snap.myLocked) {
        this.input.setDraggable(card);
        let dragStartX = cx;
        let dragStartY = cy;
        card.on("dragstart", () => {
          dragStartX = card.x;
          dragStartY = card.y;
          card.setDepth(50);
        });
        card.on("drag", (_pointer: Phaser.Input.Pointer, dragX: number, dragY: number) => {
          card.x = dragX;
          card.y = dragY;
        });
        card.on("dragend", () => {
          card.setDepth(0);
          const hit = this.slotZones.find(
            (z) =>
              Math.abs(card.x - z.x) <= z.w / 2 &&
              Math.abs(card.y - z.y) <= z.h / 2
          );
          if (hit) {
            auctionSocket.placeSlot(hit.slot, alien.id);
            this.selectedAlienId = null;
            VfxEngine.emitBurst(this, hit.x, hit.y, COLORS.OMNITRIX_GREEN, 12);
          } else {
            card.x = dragStartX;
            card.y = dragStartY;
          }
        });
      }

      this.poolContainer.add(card);
    });

    // Lock button
    this.lockBtnContainer.removeAll(true);
    const allFilled = SLOTS.every((s) => Boolean(snap.myPlacements?.[s]));
    if (snap.myLocked) {
      const lockedBadge = this.add
        .text(640, 636, "LINEUP LOCKED — WAITING FOR OPPONENT...", {
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "18px",
          fontStyle: "bold",
          color: HEX.ENERGY_GLOW,
        })
        .setOrigin(0.5);
      this.lockBtnContainer.add(lockedBadge);
    } else if (allFilled) {
      const btn = makeButton(
        this,
        640,
        636,
        300,
        46,
        "CONFIRM & LOCK LINEUP",
        () => {
          auctionSocket.lockLineup();
        },
        true
      );
      this.lockBtnContainer.add(btn);
    } else {
      const remaining = SLOTS.filter((s) => !snap.myPlacements?.[s]).length;
      const hint = this.add
        .text(640, 636, `Assign ${remaining} more slot(s) to lock lineup`, {
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "15px",
          color: HEX.MUTED,
        })
        .setOrigin(0.5);
      this.lockBtnContainer.add(hint);
    }
  }
}
