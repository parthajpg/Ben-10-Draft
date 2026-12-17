export type ActiveGameMode = "DRAFT" | "AUCTION";

export interface ActiveSessionData {
  mode: ActiveGameMode;
  roomCode: string;
  playerId: string;
  playerToken: string;
}

const STORAGE_KEY = "ben10_active_session";

export function saveActiveSession(data: ActiveSessionData): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function getActiveSession(): ActiveSessionData | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveSessionData>;
    if (
      (parsed.mode === "DRAFT" || parsed.mode === "AUCTION") &&
      typeof parsed.roomCode === "string" &&
      parsed.roomCode.length > 0 &&
      typeof parsed.playerId === "string" &&
      parsed.playerId.length > 0 &&
      typeof parsed.playerToken === "string" &&
      parsed.playerToken.length > 0
    ) {
      return {
        mode: parsed.mode,
        roomCode: parsed.roomCode,
        playerId: parsed.playerId,
        playerToken: parsed.playerToken,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearActiveSession(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
