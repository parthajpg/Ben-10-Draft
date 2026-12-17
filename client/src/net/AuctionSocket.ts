import { AlienDto } from "../types";
import { saveActiveSession } from "./ActiveSession";

export type AuctionSlotKey = "S1" | "S2" | "S3" | "S4" | "S5";

export interface AuctionPlayerSummary {
  playerId: string;
  displayName: string;
  ready: boolean;
  connected: boolean;
  budget: number;
  acquiredCount: number;
  lineupLocked: boolean;
  slotWins?: number;
}

export interface AuctionVerdict {
  slot: AuctionSlotKey;
  alienAId: string;
  alienAName: string;
  alienBId: string;
  alienBName: string;
  verdict: "PLAYER_1_WIN" | "PLAYER_2_WIN" | "DRAW" | "NEEDS_REVIEW";
  winningPlayerId: string | null;
  explanation: string;
  abilitiesConsidered: string;
  countersConsidered: string;
  canonEvidence: string;
  sourceReferences: string;
  confidence: string;
  evidenceBasis: string;
  aiProvider: string;
  aiModel: string;
}

export interface AuctionSnapshot {
  roomCode: string;
  matchId: string;
  state: string;
  youPlayerId: string;
  isOwner: boolean;
  maxPlayers?: number;
  config: {
    startingBudget: number;
    startingBid: number;
    minIncrement: number;
    auctionDurationSeconds: number;
    aliensPerPlayer: number;
  };
  players: AuctionPlayerSummary[];
  auction: {
    currentAlien: AlienDto | null;
    currentIndex: number;
    poolSize: number;
    highestBid: number;
    highestBidderId: string | null;
    roundDeadlineEpochMs: number | null;
    bidHistory: { playerId: string; displayName: string; amount: number }[];
    lastRoundStatus: string;
  };
  myAcquired: AlienDto[];
  myPlacements: Partial<Record<AuctionSlotKey, string>>;
  myLocked: boolean;
  opponentAcquired: AlienDto[];
  opponentLocked: boolean;
  opponentPlacements?: Partial<Record<AuctionSlotKey, string>>;
  results?: {
    verdicts: AuctionVerdict[];
    matchupPlayers?: { playerAId: string; playerAName: string; playerBId: string; playerBName: string }[];
    playerWins?: Record<string, number>;
    player1Wins: number;
    player2Wins: number;
    draws: number;
    needsReviewCount: number;
    winnerPlayerId: string;
    draw: boolean;
  };
}

export interface AuctionWsEnvelope {
  type: string;
  matchId?: string;
  payload: Record<string, unknown>;
}

class AuctionSocket {
  private ws: WebSocket | null = null;
  private listeners = new Set<(msg: AuctionWsEnvelope) => void>();
  private errorListeners = new Set<(err: string) => void>();

  public latest: AuctionSnapshot | null = null;
  public roomCode = "";
  public playerId = "";
  public playerToken = "";

  public connect(roomCode: string, playerId: string, playerToken: string): void {
    this.disconnect();
    this.roomCode = roomCode;
    this.playerId = playerId;
    this.playerToken = playerToken;
    saveActiveSession({ mode: "AUCTION", roomCode, playerId, playerToken });

    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsBase = import.meta.env.VITE_WS_BASE ?? `${proto}//${window.location.host}`;
    const wsUrl = import.meta.env.VITE_AUCTION_WS_URL ?? `${wsBase}/ws/auction`;
    this.ws = new WebSocket(wsUrl);

    this.ws.onopen = () => {
      this.send("JOIN_AUCTION", { roomCode, playerToken });
    };

    this.ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as AuctionWsEnvelope;
        if (msg.type === "ERROR") {
          this.errorListeners.forEach((cb) => cb(String(msg.payload?.message ?? "Auction error")));
          return;
        }
        if (msg.type === "PLAYER_OUTBID") {
          this.errorListeners.forEach((cb) => cb(`Outbid! New highest bid: ${msg.payload?.newHighestBid}`));
          return;
        }
        if (msg.payload && "roomCode" in msg.payload) {
          this.latest = msg.payload as unknown as AuctionSnapshot;
        }
        this.listeners.forEach((cb) => cb(msg));
      } catch {}
    };
  }

  public disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.latest = null;
  }

  public onMessage(cb: (msg: AuctionWsEnvelope) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  public onError(cb: (err: string) => void): () => void {
    this.errorListeners.add(cb);
    return () => this.errorListeners.delete(cb);
  }

  public send(type: string, payload: Record<string, unknown> = {}): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({
      type,
      matchId: this.latest?.matchId ?? null,
      eventId: crypto.randomUUID(),
      timestamp: Date.now(),
      payload,
    }));
  }

  public setReady(ready: boolean): void { this.send("PLAYER_READY", { ready }); }
  public startAuction(): void { this.send("START_AUCTION"); }
  public placeBid(amount: number): void { this.send("PLACE_BID", { amount }); }
  public passRound(): void { this.send("PASS_ROUND"); }
  public placeSlot(slot: AuctionSlotKey, alienId: string): void { this.send("PLACE_SLOT", { slot, alienId }); }
  public lockLineup(): void { this.send("LOCK_LINEUP"); }
}

export const auctionSocket = new AuctionSocket();
