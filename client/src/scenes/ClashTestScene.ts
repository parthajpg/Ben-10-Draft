import Phaser from "phaser";
import { COLORS, HEX } from "../theme";
import { makeButton } from "../ui/UiHelpers";
import { BackgroundFx } from "../vfx/BackgroundFx";
import { VfxEngine } from "../vfx/VfxEngine";
import { sound } from "../audio/SoundManager";

interface TowerState {
  id: string;
  label: string;
  team: "PLAYER" | "ENEMY";
  lane: "LEFT" | "RIGHT" | "BASE";
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  hpBar?: Phaser.GameObjects.Rectangle;
  hpText?: Phaser.GameObjects.Text;
}

interface UnitState {
  team: "PLAYER" | "ENEMY";
  lane: "LEFT" | "RIGHT";
  progress: number; // 0 (player end) -> 1 (enemy end)
  hp: number;
  maxHp: number;
  dmg: number;
  attackCooldown: number;
  sprite: Phaser.GameObjects.Image;
  hpBar: Phaser.GameObjects.Rectangle;
}

export class ClashTestScene extends Phaser.Scene {
  private charge = 5.0;
  private readonly maxCharge = 10.0;
  private selectedCard = true;
  private chargeFill!: Phaser.GameObjects.Rectangle;
  private chargeText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private towers: TowerState[] = [];
  private units: UnitState[] = [];
  private enemySpawnTimer = 4.5;
  private matchEnded = false;

  // Isometric 3/4 lane endpoints matching arena_ground_3_4.png
  private readonly lanes = {
    LEFT: { startX: 350, startY: 430, endX: 695, endY: 225 },
    RIGHT: { startX: 540, startY: 545, endX: 890, endY: 330 },
  };

  constructor() {
    super("ClashTestScene");
  }

  preload(): void {
    if (!this.textures.exists("clash_arena_ground")) {
      this.load.image("clash_arena_ground", "/sprites/arena_ground_3_4.png");
    }
    if (!this.textures.exists("clash_four_arms_front")) {
      this.load.image("clash_four_arms_front", "/sprites/four_arms_3_4.png");
    }
    if (!this.textures.exists("clash_four_arms_back")) {
      this.load.image("clash_four_arms_back", "/sprites/four_arms_3_4_back.png");
    }
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.ALIEN_BLACK);
    BackgroundFx.attach(this, COLORS.OMNITRIX_GREEN);
    this.charge = 5.0;
    this.selectedCard = true;
    this.units = [];
    this.enemySpawnTimer = 4.5;
    this.matchEnded = false;

    this.add
      .text(640, 26, "OMNITRIX CLASH — 3/4 VIEW TEST", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "24px",
        fontStyle: "bold",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(0.5);

    this.statusText = this.add
      .text(640, 54, "CLICK LEFT OR RIGHT LANE ON THE GROUND TO DEPLOY FOUR ARMS (4 CHARGE)", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "13px",
        color: HEX.ENERGY_GLOW,
      })
      .setOrigin(0.5);

    // 3/4 Arena Ground render from Blender
    const ground = this.add.image(640, 350, "clash_arena_ground");
    ground.setDisplaySize(1080, 608);

    // Towers (Player Blue on bottom-left, Enemy Red on top-right)
    this.towers = [
      { id: "p_out_l", label: "OUTPOST L", team: "PLAYER", lane: "LEFT", x: 385, y: 390, hp: 1400, maxHp: 1400 },
      { id: "p_out_r", label: "OUTPOST R", team: "PLAYER", lane: "RIGHT", x: 545, y: 495, hp: 1400, maxHp: 1400 },
      { id: "p_base", label: "PLUMBER BASE", team: "PLAYER", lane: "BASE", x: 335, y: 485, hp: 2400, maxHp: 2400 },
      { id: "e_out_l", label: "ENEMY OUTPOST L", team: "ENEMY", lane: "LEFT", x: 675, y: 215, hp: 1400, maxHp: 1400 },
      { id: "e_out_r", label: "ENEMY OUTPOST R", team: "ENEMY", lane: "RIGHT", x: 850, y: 315, hp: 1400, maxHp: 1400 },
      { id: "e_base", label: "ENEMY BASE", team: "ENEMY", lane: "BASE", x: 825, y: 205, hp: 2400, maxHp: 2400 },
    ];

    this.towers.forEach((t) => {
      this.add.rectangle(t.x, t.y - 38, 68, 8, 0x111511, 0.9).setStrokeStyle(1, COLORS.METALLIC_SHADOW);
      t.hpBar = this.add
        .rectangle(t.x - 33, t.y - 38, 66, 6, t.team === "PLAYER" ? 0x3b82f6 : 0xef4444)
        .setOrigin(0, 0.5);
      t.hpText = this.add
        .text(t.x, t.y - 50, `${t.label} ${t.hp}`, {
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "10px",
          fontStyle: "bold",
          color: HEX.PLATINUM_WHITE,
        })
        .setOrigin(0.5);
    });

    // Interactive Left/Right Lane deploy zones
    const makeLaneZone = (lane: "LEFT" | "RIGHT", x: number, y: number, label: string) => {
      const zone = this.add
        .rectangle(x, y, 160, 76, COLORS.OMNITRIX_GREEN, 0.14)
        .setStrokeStyle(2, COLORS.ENERGY_GLOW, 0.6)
        .setInteractive({ useHandCursor: true });
      this.add
        .text(x, y, label, {
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "12px",
          fontStyle: "bold",
          color: HEX.ENERGY_GLOW,
        })
        .setOrigin(0.5);
      zone.on("pointerover", () => zone.setFillStyle(COLORS.OMNITRIX_GREEN, 0.28));
      zone.on("pointerout", () => zone.setFillStyle(COLORS.OMNITRIX_GREEN, 0.14));
      zone.on("pointerdown", () => this.deployFourArms(lane));
    };

    makeLaneZone("LEFT", 460, 380, "DEPLOY LEFT LANE");
    makeLaneZone("RIGHT", 640, 485, "DEPLOY RIGHT LANE");

    // Bottom HUD: Charge bar + Four Arms card
    this.add.rectangle(640, 662, 680, 92, COLORS.PANEL_BG, 0.94).setStrokeStyle(2, COLORS.OMNITRIX_GREEN);

    // Four Arms Card
    this.add.rectangle(410, 662, 160, 76, 0x1a2617).setStrokeStyle(2, COLORS.ENERGY_GLOW);
    const thumb = this.add.image(362, 662, "clash_four_arms_front");
    thumb.setDisplaySize(54, 54);
    this.add.text(398, 636, "FOUR ARMS", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "13px",
      fontStyle: "bold",
      color: HEX.PLATINUM_WHITE,
    });
    this.add.text(398, 654, "COST: 4 CHARGE", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "11px",
      color: HEX.ENERGY_GLOW,
    });
    this.add.text(398, 672, "HP 900 | DMG 140", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "11px",
      color: HEX.MUTED,
    });

    // Charge Bar
    this.add.text(530, 638, "OMNITRIX CHARGE", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "12px",
      fontStyle: "bold",
      color: HEX.OMNITRIX_GREEN,
    });
    this.add.rectangle(730, 664, 400, 22, 0x111511).setStrokeStyle(1, COLORS.METALLIC_SHADOW);
    this.chargeFill = this.add.rectangle(531, 664, 200, 18, COLORS.OMNITRIX_GREEN).setOrigin(0, 0.5);
    this.chargeText = this.add
      .text(730, 664, "5 / 10", {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "12px",
        fontStyle: "bold",
        color: HEX.PLATINUM_WHITE,
      })
      .setOrigin(0.5);

    makeButton(this, 120, 662, 180, 44, "BACK TO MENU", () => {
      this.scene.start("MenuScene");
    });
  }

  private deployFourArms(lane: "LEFT" | "RIGHT"): void {
    if (this.matchEnded || !this.selectedCard) return;
    if (this.charge < 4) {
      this.statusText.setColor(HEX.DANGER).setText("NOT ENOUGH CHARGE! (NEED 4)");
      return;
    }
    sound.unlock();
    sound.playPlace();
    this.charge -= 4;
    this.spawnUnit("PLAYER", lane);
    this.statusText.setColor(HEX.ENERGY_GLOW).setText(`DEPLOYED FOUR ARMS IN ${lane} LANE!`);
  }

  private spawnUnit(team: "PLAYER" | "ENEMY", lane: "LEFT" | "RIGHT"): void {
    const progress = team === "PLAYER" ? 0.14 : 0.86;
    const pos = this.lanePos(lane, progress);
    const tex = team === "PLAYER" ? "clash_four_arms_back" : "clash_four_arms_front";
    const sprite = this.add.image(pos.x, pos.y, tex);
    sprite.setDisplaySize(68, 68);
    if (team === "ENEMY") sprite.setTint(0xff9999);
    const hpBar = this.add
      .rectangle(pos.x - 20, pos.y - 36, 40, 5, team === "PLAYER" ? 0x3b82f6 : 0xef4444)
      .setOrigin(0, 0.5);

    VfxEngine.emitShockwave(this, pos.x, pos.y, team === "PLAYER" ? COLORS.OMNITRIX_GREEN : 0xef4444, 55);
    this.units.push({
      team,
      lane,
      progress,
      hp: 900,
      maxHp: 900,
      dmg: 140,
      attackCooldown: 0,
      sprite,
      hpBar,
    });
  }

  private lanePos(lane: "LEFT" | "RIGHT", progress: number): { x: number; y: number } {
    const l = this.lanes[lane];
    return {
      x: Phaser.Math.Linear(l.startX, l.endX, progress),
      y: Phaser.Math.Linear(l.startY, l.endY, progress),
    };
  }

  update(_time: number, deltaMs: number): void {
    if (this.matchEnded) return;
    const dt = deltaMs / 1000;

    // Regenerate Charge (1 per 2.2s)
    this.charge = Math.min(this.maxCharge, this.charge + dt / 2.2);
    this.chargeFill.width = (this.charge / this.maxCharge) * 398;
    this.chargeText.setText(`${Math.floor(this.charge)} / 10`);

    // Periodic Enemy Four Arms wave for testing combat
    this.enemySpawnTimer -= dt;
    if (this.enemySpawnTimer <= 0) {
      this.enemySpawnTimer = 8.5;
      this.spawnUnit("ENEMY", Math.random() < 0.5 ? "LEFT" : "RIGHT");
    }

    // Update units
    for (const u of this.units) {
      if (u.hp <= 0) continue;
      u.attackCooldown = Math.max(0, u.attackCooldown - dt);

      // Find opposing unit in same lane within range
      const enemyUnit = this.units.find(
        (other) => other.team !== u.team && other.lane === u.lane && other.hp > 0 && Math.abs(other.progress - u.progress) < 0.09
      );
      if (enemyUnit) {
        if (u.attackCooldown <= 0) {
          u.attackCooldown = 1.0;
          enemyUnit.hp -= u.dmg;
          VfxEngine.emitBurst(this, enemyUnit.sprite.x, enemyUnit.sprite.y, COLORS.ENERGY_GLOW, 6, 80);
        }
        continue;
      }

      // Check opposing tower in lane (or base if outpost destroyed)
      const enemyTeam = u.team === "PLAYER" ? "ENEMY" : "PLAYER";
      const outpost = this.towers.find((t) => t.team === enemyTeam && t.lane === u.lane && t.hp > 0);
      const targetTower = outpost ?? this.towers.find((t) => t.team === enemyTeam && t.lane === "BASE" && t.hp > 0);

      const targetProgress = outpost ? (u.team === "PLAYER" ? 0.84 : 0.16) : (u.team === "PLAYER" ? 0.98 : 0.02);
      const dist = Math.abs(targetProgress - u.progress);

      if (targetTower && dist < 0.07) {
        if (u.attackCooldown <= 0) {
          u.attackCooldown = 1.1;
          targetTower.hp = Math.max(0, targetTower.hp - u.dmg);
          VfxEngine.emitShockwave(this, targetTower.x, targetTower.y, COLORS.OMNITRIX_GREEN, 50);
          VfxEngine.shakeCamera(this, 0.004, 90);
          this.refreshTower(targetTower);
          if (targetTower.lane === "BASE" && targetTower.hp <= 0) {
            this.endMatch(u.team === "PLAYER" ? "VICTORY! ENEMY PLUMBER BASE DESTROYED!" : "DEFEAT! YOUR PLUMBER BASE FELL!");
          }
        }
      } else {
        const dir = u.team === "PLAYER" ? 1 : -1;
        u.progress = Phaser.Math.Clamp(u.progress + dir * 0.08 * dt, 0.02, 0.98);
        const pos = this.lanePos(u.lane, u.progress);
        u.sprite.setPosition(pos.x, pos.y);
        u.hpBar.setPosition(pos.x - 20, pos.y - 36);
      }

      u.hpBar.width = Math.max(0, (u.hp / u.maxHp) * 40);
    }

    // Clean dead units
    this.units = this.units.filter((u) => {
      if (u.hp <= 0) {
        u.sprite.destroy();
        u.hpBar.destroy();
        return false;
      }
      return true;
    });
  }

  private refreshTower(t: TowerState): void {
    if (t.hpBar) t.hpBar.width = (t.hp / t.maxHp) * 66;
    if (t.hpText) t.hpText.setText(t.hp > 0 ? `${t.label} ${t.hp}` : `${t.label} DESTROYED`);
  }

  private endMatch(msg: string): void {
    this.matchEnded = true;
    this.statusText.setColor(HEX.OMNITRIX_GREEN).setText(msg);
    VfxEngine.emitVictoryConfetti(this, 640, 260);
  }
}
