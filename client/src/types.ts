export type Rarity = "COMMON" | "UNCOMMON" | "RARE" | "EPIC" | "LEGENDARY" | "MYTHIC";

export type Category =
  | "IQ"
  | "STRENGTH"
  | "SPEED"
  | "DURABILITY"
  | "BATTLE_IQ"
  | "SPECIAL_ABILITY";

export const CATEGORIES: { key: Category; label: string; short: string }[] = [
  { key: "IQ", label: "IQ", short: "IQ" },
  { key: "STRENGTH", label: "Strength", short: "STR" },
  { key: "SPEED", label: "Speed", short: "SPD" },
  { key: "DURABILITY", label: "Durability", short: "DUR" },
  { key: "BATTLE_IQ", label: "Battle IQ", short: "BIQ" },
  { key: "SPECIAL_ABILITY", label: "Special Ability", short: "SPC" },
];

export interface UniverseDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  accentColor: string;
  bgColor: string;
  logoPath?: string;
  backgroundPath?: string;
  contentVersion: number;
}

export interface AlienDto {
  id: string;
  name: string;
  series: string;
  universeId?: string;
  rarity: Rarity;
  description: string;
  specialAbility: string;
  strengths: string;
  weaknesses: string;
  stats: Record<Category, number>;
  portraitPath: string;
  battleArtPath: string;
  assetStatus: string;
}

export interface PlayerSummary {
  playerId: string;
  displayName: string;
  ready: boolean;
  connected: boolean;
}

export interface ParticipantScore {
  playerId: string;
  alienId: string;
  alienName: string;
  score: number;
  pointsAwarded: number;
}

export interface CategoryOutcome {
  category: Category;
  p1AlienId: string;
  p1AlienName: string;
  p1Score: number;
  p2AlienId: string;
  p2AlienName: string;
  p2Score: number;
  p1Points: number;
  p2Points: number;
  winnerPlayerId: string | null;
  tie: boolean;
  participantScores?: ParticipantScore[];
}

export interface BattleOutcome {
  categories: CategoryOutcome[];
  player1TotalPoints: number;
  player2TotalPoints: number;
  playerPoints?: Record<string, number>;
  winnerPlayerId: string | null;
  draw: boolean;
}

export interface DraftSnapshot {
  pool: AlienDto[];
  currentTurnPlayerId: string | null;
  turnNumber: number;
  draftComplete: boolean;
  alienOwners: Record<string, string>;
  myPlacements: Partial<Record<Category, string>>;
  opponentFilledCount: number;
  myLocked: boolean;
  bothLocked: boolean;
  turnDeadlineEpochMs: number | null;
  opponentPlacements?: Partial<Record<Category, string>>;
}

export interface RoomSnapshot {
  roomCode: string;
  matchId: string;
  state: string;
  turnTimeoutSeconds: number;
  maxPlayers?: number;
  youPlayerId: string;
  isOwner: boolean;
  players: PlayerSummary[];
  draft?: DraftSnapshot;
  battleOutcome?: BattleOutcome;
  rematchVotes?: Record<string, boolean>;
}

export interface MatchSummary {
  matchId: string;
  mode?: string;
  roomCode: string;
  player1Name: string;
  player2Name: string;
  player1Points: number;
  player2Points: number;
  playersSummary?: string;
  winnerName: string | null;
  draw: boolean;
  completedAt: string;
}

export interface PlayerProfileDto {
  profileId: string;
  displayName: string;
  email?: string | null;
  avatarUrl?: string | null;
  guest?: boolean;
  favoriteAlienId?: string | null;
  coins: number;
  xp: number;
  level?: number;
  nextLevelXp?: number;
  trophies?: number;
  rankTitle: string;
  matchesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  currentStreak: number;
  bestStreak: number;
}

export interface CoinTransactionDto {
  id: string;
  amount: number;
  reason: string;
  mode: string;
  createdAt: string;
}
