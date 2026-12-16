import Phaser from "phaser";
import { sound } from "../audio/SoundManager";
import { COLORS, HEX } from "../theme";
import { AlienDto } from "../types";
import { getRaritySpec, RarityVisualSpec } from "../vfx/RarityConfig";
import { VfxEngine } from "../vfx/VfxEngine";

export interface AlienCardOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  alien: AlienDto;
  selected?: boolean;
  drafted?: boolean;
  ownerTag?: "YOU" | "OPP";
  interactive?: boolean;
  onClick?: () => void;
}

export class AlienCard extends Phaser.GameObjects.Container {
  private spec: RarityVisualSpec;
  private bg: Phaser.GameObjects.Rectangle;
  private shadow: Phaser.GameObjects.Rectangle;
  private auraRing?: Phaser.GameObjects.Rectangle;
  private sheen?: Phaser.GameObjects.Rectangle;
  private selectRing?: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene, opts: AlienCardOptions) {
    super(scene, opts.x, opts.y);
    this.spec = getRaritySpec(opts.alien.rarity);

    const w = opts.width;
    const h = opts.height;
    const drafted = Boolean(opts.drafted);
    const selected = Boolean(opts.selected) && !drafted;
    const isLarge = w >= 220;

    // Dynamic shadow depth
    this.shadow = scene.add.rectangle(5, 8, w, h, 0x000000, drafted ? 0.2 : 0.55);
    this.add(this.shadow);

    // Outer rarity aura for Epic / Legendary / Mythic
    if (this.spec.auraPulse && !drafted) {
      this.auraRing = scene.add.rectangle(0, 0, w + 10, h + 10, this.spec.glowColor, 0.14);
      this.auraRing.setStrokeStyle(1, this.spec.glowColor, 0.6);
      this.add(this.auraRing);

      if (!sound.reducedMotion) {
        scene.tweens.add({
          targets: this.auraRing,
          alpha: { from: 0.1, to: 0.32 },
          scaleX: { from: 1, to: 1.03 },
          scaleY: { from: 1, to: 1.03 },
          duration: 1100,
          yoyo: true,
          repeat: -1,
          ease: "Sine.easeInOut",
        });
      }
    }

    // Card body
    this.bg = scene.add.rectangle(
      0,
      0,
      w,
      h,
      drafted ? 0x101410 : this.spec.bgColor,
      drafted ? 0.65 : 1
    );
    this.bg.setStrokeStyle(selected ? 3 : 2, selected ? COLORS.ENERGY_GLOW : this.spec.borderColor);
    this.add(this.bg);

    // Inner metallic bevel frame
    const inner = scene.add.rectangle(0, 0, w - 8, h - 8, 0x000000, 0);
    inner.setStrokeStyle(1, this.spec.glowColor, drafted ? 0.1 : 0.28);
    this.add(inner);

    const targetW = w - 6;
    const targetH = h - 6;

    const topH = 24;
    const botH = isLarge ? 38 : 30;

    // Show / rarity full-card backdrop covering the entire card
    const cardFillBg = scene.add.rectangle(0, 0, targetW, targetH, this.spec.bgColor, drafted ? 0.45 : 0.92);
    this.add(cardFillBg);

    if (!drafted) {
      if (scene.textures.exists("bg_cosmic_nebula")) {
        const showBg = scene.add.image(0, 0, "bg_cosmic_nebula");
        showBg.setDisplaySize(targetW, targetH);
        const tint =
          this.spec.id === "LEGENDARY"
            ? 0xe8c56b
            : this.spec.id === "MYTHIC"
              ? 0xb388ff
              : this.spec.glowColor;
        showBg.setTint(tint);
        showBg.setAlpha(this.spec.id === "LEGENDARY" || this.spec.id === "MYTHIC" ? 0.78 : 0.38);
        this.add(showBg);
      }
      if (this.spec.id === "MYTHIC" && scene.textures.exists("vfx_mythic_crest")) {
        const crest = scene.add.image(0, -4, "vfx_mythic_crest");
        crest.setDisplaySize(targetW * 0.84, targetW * 0.84);
        crest.setAlpha(0.55);
        this.add(crest);
        if (!sound.reducedMotion) {
          scene.tweens.add({ targets: crest, angle: 360, duration: 16000, repeat: -1, ease: "Linear" });
        }
      } else if (scene.textures.exists("vfx_omnitrix_ring")) {
        const omniShow = scene.add.image(0, -4, "vfx_omnitrix_ring");
        omniShow.setDisplaySize(targetW * 0.76, targetW * 0.76);
        omniShow.setTint(this.spec.id === "LEGENDARY" ? COLORS.OMNITRIX_GREEN : this.spec.glowColor);
        omniShow.setAlpha(this.spec.id === "LEGENDARY" ? 0.34 : 0.22);
        this.add(omniShow);
      }
    }

    // Character artwork framed cleanly inside the card without clipping or overflow
    const texKey = `alien_${opts.alien.id}`;
    const hasImg = scene.textures.exists(texKey);
    const availW = targetW - 6;
    const availH = targetH - topH - botH - 4;
    const artCenterY = (-h / 2 + 3 + topH + (h / 2 - 3 - botH)) / 2;

    if (hasImg) {
      const portrait = scene.add.image(0, artCenterY, texKey);
      const scale = Math.min(availW / portrait.width, availH / portrait.height);
      portrait.setScale(scale);
      if (drafted) portrait.setAlpha(0.32);
      this.add(portrait);
    } else if (scene.textures.exists("vfx_omnitrix_ring")) {
      const badge = scene.add.image(0, artCenterY, "vfx_omnitrix_ring");
      badge.setDisplaySize(Math.min(availW, availH) * 0.68, Math.min(availW, availH) * 0.68);
      badge.setAlpha(drafted ? 0.25 : 0.65);
      this.add(badge);
    }

    // Top & bottom scrims for crisp Rarity + Name readability
    const topScrim = scene.add.rectangle(0, -h / 2 + topH / 2 + 2, targetW, topH, 0x0a0d0a, 0.8);
    const botScrim = scene.add.rectangle(0, h / 2 - botH / 2 - 2, targetW, botH, 0x0a0d0a, 0.86);
    botScrim.setStrokeStyle(1, this.spec.borderColor, 0.45);
    this.add([topScrim, botScrim]);

    // Selection pulsing ring
    if (selected) {
      this.selectRing = scene.add.rectangle(0, 0, w + 12, h + 12, COLORS.ENERGY_GLOW, 0);
      this.selectRing.setStrokeStyle(2, COLORS.ENERGY_GLOW, 0.95);
      this.add(this.selectRing);
      if (!sound.reducedMotion) {
        scene.tweens.add({
          targets: this.selectRing,
          alpha: { from: 0.95, to: 0.35 },
          duration: 550,
          yoyo: true,
          repeat: -1,
        });
      }
    }

    // Header: Rarity badge + Series/Owner
    this.add(
      scene.add.text(-w / 2 + 10, -h / 2 + 8, this.spec.label, {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: isLarge ? "11px" : "10px",
        fontStyle: "bold",
        color: this.spec.borderHex,
      })
    );

    if (opts.ownerTag) {
      this.add(
        scene.add
          .text(w / 2 - 10, -h / 2 + 8, opts.ownerTag, {
            fontFamily: "Segoe UI, sans-serif",
            fontSize: "11px",
            fontStyle: "bold",
            color: opts.ownerTag === "YOU" ? HEX.OMNITRIX_GREEN : HEX.DANGER,
          })
          .setOrigin(1, 0)
      );
    } else {
      this.add(
        scene.add
          .text(w / 2 - 10, -h / 2 + 8, opts.alien.series.toUpperCase(), {
            fontFamily: "Segoe UI, sans-serif",
            fontSize: "9px",
            color: HEX.PLATINUM_WHITE,
          })
          .setOrigin(1, 0)
      );
    }

    // Nameplate only (no stats on card)
    const nameY = h / 2 - botH / 2 - 2;
    this.add(
      scene.add
        .text(0, nameY, opts.alien.name.toUpperCase(), {
          fontFamily: "Segoe UI, sans-serif",
          fontSize: isLarge ? "17px" : "13px",
          fontStyle: "bold",
          color: drafted ? HEX.MUTED : HEX.PLATINUM_WHITE,
        })
        .setOrigin(0.5)
    );

    // Holographic light-sweep sheen for Rare+
    if (this.spec.shimmerEnabled && !drafted && !sound.reducedMotion) {
      this.sheen = scene.add.rectangle(-w * 0.35, 0, 20, h - 8, this.spec.glowColor, 0.11);
      this.sheen.setAngle(14);
      this.add(this.sheen);
      scene.tweens.add({
        targets: this.sheen,
        x: w * 0.35,
        alpha: { from: 0.03, to: 0.14 },
        duration: this.spec.shimmerDurationMs,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }

    // Interactive hover + click
    if (opts.interactive && !drafted) {
      this.setSize(w, h);
      this.setInteractive({ useHandCursor: true });

      this.on("pointerover", (pointer: Phaser.Input.Pointer) => {
        this.setDepth(20);
        this.bg.setStrokeStyle(3, this.spec.glowColor);
        if (!sound.reducedMotion) {
          const dx = (pointer.x - this.x) / (w * 0.5);
          scene.tweens.add({
            targets: this,
            scaleX: this.spec.hoverScale,
            scaleY: this.spec.hoverScale,
            rotation: Phaser.Math.Clamp(dx, -1, 1) * this.spec.hoverTiltRad,
            duration: 110,
            ease: "Cubic.easeOut",
          });
          this.shadow.setPosition(8, 14);
        }
      });

      this.on("pointerout", () => {
        this.setDepth(0);
        this.bg.setStrokeStyle(selected ? 3 : 2, selected ? COLORS.ENERGY_GLOW : this.spec.borderColor);
        if (!sound.reducedMotion) {
          scene.tweens.add({
            targets: this,
            scaleX: 1,
            scaleY: 1,
            rotation: 0,
            duration: 130,
            ease: "Cubic.easeOut",
          });
          this.shadow.setPosition(5, 8);
        }
      });

      this.on("pointerdown", () => {
        sound.unlock();
        sound.playSelect();
        VfxEngine.emitBurst(scene, this.x, this.y, this.spec.glowColor, 10, 140);
        if (!sound.reducedMotion) {
          scene.tweens.add({
            targets: this,
            scaleX: 0.94,
            scaleY: 0.94,
            duration: 60,
            yoyo: true,
            onComplete: () => opts.onClick?.(),
          });
        } else {
          opts.onClick?.();
        }
      });
    }

    scene.add.existing(this);
  }

  public playReveal(delayMs = 0): void {
    if (sound.reducedMotion) return;
    this.setScale(0.75);
    this.setAlpha(0);
    this.scene.tweens.add({
      targets: this,
      scaleX: 1,
      scaleY: 1,
      alpha: 1,
      delay: delayMs,
      duration: this.spec.revealDurationMs,
      ease: "Back.easeOut",
      onStart: () => {
        if (this.spec.legendaryAudio) sound.playLegendaryReveal();
        VfxEngine.emitBurst(this.scene, this.x, this.y, this.spec.glowColor, this.spec.revealBurstCount, 200);
      },
    });
  }
}
