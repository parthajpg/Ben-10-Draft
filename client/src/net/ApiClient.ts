import { AlienDto, MatchSummary, UniverseDto } from "../types";

export interface RoomJoinResult {
  roomCode: string;
  matchId: string;
  playerId: string;
  playerToken: string;
  invitePath?: string;
}

const API_BASE = import.meta.env.VITE_API_BASE ?? "";

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const err = await res.json();
      msg = err.message || err.code || msg;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getUniverses: () => requestJson<UniverseDto[]>("/api/universes"),
  getAliens: (universeId?: string) =>
    requestJson<AlienDto[]>(universeId ? `/api/aliens?universeId=${encodeURIComponent(universeId)}` : "/api/aliens"),
  getHistory: () => requestJson<MatchSummary[]>("/api/history"),
  createRoom: (displayName: string, turnTimeoutSeconds = 30) =>
    requestJson<RoomJoinResult>("/api/rooms", {
      method: "POST",
      body: JSON.stringify({ displayName, turnTimeoutSeconds }),
    }),
  joinRoom: (roomCode: string, displayName: string) =>
    requestJson<RoomJoinResult>(`/api/rooms/${encodeURIComponent(roomCode.trim().toUpperCase())}/join`, {
      method: "POST",
      body: JSON.stringify({ displayName }),
    }),
  createAuctionRoom: (displayName: string, maxPlayers = 8) =>
    requestJson<RoomJoinResult>("/api/auction/rooms", {
      method: "POST",
      body: JSON.stringify({ displayName, maxPlayers }),
    }),
  joinAuctionRoom: (roomCode: string, displayName: string) =>
    requestJson<RoomJoinResult>(`/api/auction/rooms/${encodeURIComponent(roomCode.trim().toUpperCase())}/join`, {
      method: "POST",
      body: JSON.stringify({ displayName }),
    }),
};
