import Phaser from "phaser";
import { api } from "../net/ApiClient";
import { COLORS, HEX, RARITY_COLOR, RARITY_HEX } from "../theme";
import { AlienDto, Rarity } from "../types";
import { makeButton } from "../ui/UiHelpers";
import { AlienCard } from "../ui/AlienCard";
import { BackgroundFx } from "../vfx/BackgroundFx";

const RARITIES: (Rarity | "ALL")[] = ["ALL", "COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY", "MYTHIC"];

export class CollectionScene extends Phaser.Scene {
  private aliens: AlienDto[] = [];
  private filter: Rarity | "ALL" = "ALL";
  private listContainer!: Phaser.GameObjects.Container;
  private previewCard?: AlienCard;
  private detailText!: Phaser.GameObjects.Text;

  constructor() {
    super("CollectionScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.ALIEN_BLACK);
    BackgroundFx.attach(this, COLORS.OMNITRIX_GREEN);
    this.filter = "ALL";

    this.add.text(40, 28, "ALIEN COLLECTION", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "28px",
      fontStyle: "bold",
      color: HEX.PLATINUM_WHITE,
    });

    makeButton(this, 1170, 44, 150, 38, "BACK", () => this.scene.start("MenuScene"));

    RARITIES.forEach((r, idx) => {
      makeButton(this, 100 + idx * 145, 96, 132, 34, r, () => {
        this.filter = r;
        this.renderGrid();
      });
    });

    this.listContainer = this.add.container(0, 0);
    this.add.rectangle(1030, 410, 420, 540, COLORS.PANEL_BG).setStrokeStyle(2, COLORS.OMNITRIX_GREEN);
    this.detailText = this.add.text(840, 455, "Loading catalogue...", {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "13px",
      color: HEX.PLATINUM_WHITE,
      wordWrap: { width: 380 },
      lineSpacing: 4,
    });

    Promise.all([api.getUniverses().catch(() => []), api.getAliens()])
      .then(([universes, data]) => {
        this.aliens = data;
        // Dynamically load any newly published alien images
        let newImgs = 0;
        for (const a of data) {
          const key = `alien_${a.id}`;
          if (!this.textures.exists(key) && a.assetStatus === "DOWNLOADED" && a.portraitPath) {
            this.load.image(key, `/${a.portraitPath}`);
            newImgs++;
          }
        }
        if (universes.length > 0) {
          this.add.text(40, 62, `PUBLISHED UNIVERSES: ${universes.map((u) => u.name.toUpperCase()).join(" • ")}`, {
            fontFamily: "Segoe UI, sans-serif",
            fontSize: "12px",
            color: HEX.OMNITRIX_GREEN,
          });
        }
        if (newImgs > 0) {
          this.load.once(Phaser.Loader.Events.COMPLETE, () => {
            this.renderGrid();
            if (data[0]) this.showDetail(data[0]);
          });
          this.load.start();
        } else {
          this.renderGrid();
          if (data[0]) this.showDetail(data[0]);
        }
      })
      .catch((e) => {
        this.detailText.setText(`Failed to load aliens: ${(e as Error).message}`);
      });
  }

  private renderGrid(): void {
    this.listContainer.removeAll(true);
    const items = this.filter === "ALL" ? this.aliens : this.aliens.filter((a) => a.rarity === this.filter);

    items.forEach((alien, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const x = 140 + col * 240;
      const y = 180 + row * 102;

      const card = this.add.container(x, y);
      const bg = this.add.rectangle(0, 0, 224, 88, COLORS.PANEL_BG).setStrokeStyle(2, RARITY_COLOR[alien.rarity]);
      const name = this.add
        .text(0, -14, alien.name.toUpperCase(), {
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "16px",
          fontStyle: "bold",
          color: HEX.PLATINUM_WHITE,
        })
        .setOrigin(0.5);
      const rar = this.add
        .text(0, 14, `${alien.rarity} • ${alien.series}`, {
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "12px",
          color: RARITY_HEX[alien.rarity],
        })
        .setOrigin(0.5);

      card.add([bg, name, rar]);
      card.setSize(224, 88);
      card.setInteractive({ useHandCursor: true });
      card.on("pointerdown", () => this.showDetail(alien));
      this.listContainer.add(card);
    });
  }

  private showDetail(a: AlienDto): void {
    this.previewCard?.destroy();
    this.previewCard = new AlienCard(this, {
      x: 1030,
      y: 295,
      width: 230,
      height: 270,
      alien: a,
      interactive: true,
    });
    this.previewCard.playReveal();

    this.detailText.setText(
      [
        a.description,
        "",
        `Special: ${a.specialAbility}`,
        `Strengths: ${a.strengths}`,
        `Weaknesses: ${a.weaknesses}`,
      ].join("\n")
    );
  }
}
