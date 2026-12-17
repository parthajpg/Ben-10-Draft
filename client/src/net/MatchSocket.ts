import { Category, RoomSnapshot } from "../types";
import { saveActiveSession } from "./ActiveSession";

export interface WsEnvelope {
  type: string;
  matchId?: string;
  eventId?: string;
  timestamp?: number;
  payload: Record<string, unknown>;
}

export class MatchSocket {
  private ws: WebSocket | null = null;
  private listeners = new Set<(msg: WsEnvelope) => void>();
  private errorListeners = new Set<(err: string) => void>();

  public latestRoom: RoomSnapshot | null = null;
  public roomCode = "";
  public playerToken = "";
  public playerId = "";

  public connect(roomCode: string, playerId: string, playerToken: string): void {
    this.disconnect();
    this.roomCode = roomCode;
    this.playerId = playerId;
    this.playerToken = playerToken;
    saveActiveSession({ mode: "DRAFT", roomCode, playerId, playerToken });

    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsBase = import.meta.env.VITE_WS_BASE ?? `${proto}//${window.location.host}`;
    const wsUrl = import.meta.env.VITE_WS_URL ?? `${wsBase}/ws/match`;
    this.ws = new WebSocket(wsUrl);

    this.ws.onopen = () => {
      this.send("JOIN_ROOM", { roomCode, playerToken });
    };

    this.ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as WsEnvelope;
        if (msg.type === "ERROR") {
          const errMsg = String(msg.payload?.message ?? "Server error");
          this.errorListeners.forEach((cb) => cb(errMsg));
          return;
        }
        if (msg.payload && "roomCode" in msg.payload) {
          this.latestRoom = msg.payload as unknown as RoomSnapshot;
        }
        this.listeners.forEach((cb) => cb(msg));
      } catch {
        // ignore malformed frames
      }
    };

    this.ws.onerror = () => {
      this.errorListeners.forEach((cb) => cb("WebSocket connection error."));
    };
  }

  public disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.latestRoom = null;
  }

  public onMessage(cb: (msg: WsEnvelope) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  public onError(cb: (err: string) => void): () => void {
    this.errorListeners.add(cb);
    return () => this.errorListeners.delete(cb);
  }

  public send(type: string, payload: Record<string, unknown> = {}): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        type,
        matchId: this.latestRoom?.matchId ?? null,
        eventId: crypto.randomUUID(),
        timestamp: Date.now(),
        payload,
      })
    );
  }

  public setReady(ready: boolean): void {
    this.send("PLAYER_READY", { ready });
  }

  public startMatch(): void {
    this.send("START_MATCH");
  }

  public selectAndPlace(alienId: string, category: Category): void {
    this.send("SELECT_AND_PLACE", { alienId, category });
  }

  public lockLineup(): void {
    this.send("LOCK_LINEUP");
  }

  public requestRematch(): void {
    this.send("REQUEST_REMATCH");
  }
}

export const matchSocket = new MatchSocket();
