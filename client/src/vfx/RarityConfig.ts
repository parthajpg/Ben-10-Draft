import { Rarity } from "../types";

export interface RarityVisualSpec {
  id: Rarity;
  label: string;
  borderColor: number;
  borderHex: string;
  glowColor: number;
  bgColor: number;
  hoverScale: number;
  hoverTiltRad: number;
  shimmerEnabled: boolean;
  shimmerDurationMs: number;
  auraPulse: boolean;
  ambientParticles: number;
  revealDurationMs: number;
  revealBurstCount: number;
  legendaryAudio: boolean;
}

export const RARITY_SPECS: Record<Rarity, RarityVisualSpec> = {
  COMMON: {
    id: "COMMON",
    label: "COMMON",
    borderColor: 0x9aa598,
    borderHex: "#9AA598",
    glowColor: 0xcbd5c9,
    bgColor: 0x161c16,
    hoverScale: 1.03,
    hoverTiltRad: 0.012,
    shimmerEnabled: false,
    shimmerDurationMs: 0,
    auraPulse: false,
    ambientParticles: 0,
    revealDurationMs: 320,
    revealBurstCount: 6,
    legendaryAudio: false,
  },
  UNCOMMON: {
    id: "UNCOMMON",
    label: "UNCOMMON",
    borderColor: 0x4fb848,
    borderHex: "#4FB848",
    glowColor: 0x9bcb36,
    bgColor: 0x152116,
    hoverScale: 1.04,
    hoverTiltRad: 0.018,
    shimmerEnabled: false,
    shimmerDurationMs: 0,
    auraPulse: false,
    ambientParticles: 2,
    revealDurationMs: 380,
    revealBurstCount: 10,
    legendaryAudio: false,
  },
  RARE: {
    id: "RARE",
    label: "RARE",
    borderColor: 0x3b82f6,
    borderHex: "#3B82F6",
    glowColor: 0x60a5fa,
    bgColor: 0x141b29,
    hoverScale: 1.05,
    hoverTiltRad: 0.024,
    shimmerEnabled: true,
    shimmerDurationMs: 2200,
    auraPulse: false,
    ambientParticles: 4,
    revealDurationMs: 440,
    revealBurstCount: 14,
    legendaryAudio: false,
  },
  EPIC: {
    id: "EPIC",
    label: "EPIC",
    borderColor: 0xa855f7,
    borderHex: "#A855F7",
    glowColor: 0xc084fc,
    bgColor: 0x1e1529,
    hoverScale: 1.06,
    hoverTiltRad: 0.028,
    shimmerEnabled: true,
    shimmerDurationMs: 1700,
    auraPulse: true,
    ambientParticles: 7,
    revealDurationMs: 520,
    revealBurstCount: 20,
    legendaryAudio: false,
  },
  LEGENDARY: {
    id: "LEGENDARY",
    label: "LEGENDARY",
    borderColor: 0xf59e0b,
    borderHex: "#F59E0B",
    glowColor: 0xfcd34d,
    bgColor: 0x261d0f,
    hoverScale: 1.07,
    hoverTiltRad: 0.032,
    shimmerEnabled: true,
    shimmerDurationMs: 1300,
    auraPulse: true,
    ambientParticles: 12,
    revealDurationMs: 650,
    revealBurstCount: 30,
    legendaryAudio: true,
  },
  MYTHIC: {
    id: "MYTHIC",
    label: "MYTHIC",
    borderColor: 0xc7ff52,
    borderHex: "#C7FF52",
    glowColor: 0x9bcb36,
    bgColor: 0x162612,
    hoverScale: 1.08,
    hoverTiltRad: 0.036,
    shimmerEnabled: true,
    shimmerDurationMs: 1000,
    auraPulse: true,
    ambientParticles: 16,
    revealDurationMs: 750,
    revealBurstCount: 36,
    legendaryAudio: true,
  },
};

export function getRaritySpec(rarity: Rarity | string): RarityVisualSpec {
  return RARITY_SPECS[(rarity as Rarity)] ?? RARITY_SPECS.COMMON;
}
