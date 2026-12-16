import { Rarity } from "./types";

export const COLORS = {
  OMNITRIX_GREEN: 0x9bcb36,
  ALIEN_BLACK: 0x111511,
  PLATINUM_WHITE: 0xe9efe3,
  DEEP_ALIEN_GREEN: 0x416b26,
  ENERGY_GLOW: 0xc7ff52,
  METALLIC_SHADOW: 0x303a2c,
  PANEL_BG: 0x182018,
  DANGER: 0xe05252,
} as const;

export const HEX = {
  OMNITRIX_GREEN: "#9BCB36",
  ALIEN_BLACK: "#111511",
  PLATINUM_WHITE: "#E9EFE3",
  DEEP_ALIEN_GREEN: "#416B26",
  ENERGY_GLOW: "#C7FF52",
  METALLIC_SHADOW: "#303A2C",
  MUTED: "#9AA896",
  DANGER: "#E05252",
} as const;

export const RARITY_COLOR: Record<Rarity, number> = {
  COMMON: 0x8a9588,
  UNCOMMON: 0x4fb848,
  RARE: 0x3b82f6,
  EPIC: 0xa855f7,
  LEGENDARY: 0xf59e0b,
  MYTHIC: 0xc7ff52,
};

export const RARITY_HEX: Record<Rarity, string> = {
  COMMON: "#8A9588",
  UNCOMMON: "#4FB848",
  RARE: "#3B82F6",
  EPIC: "#A855F7",
  LEGENDARY: "#F59E0B",
  MYTHIC: "#C7FF52",
};
