/**
 * Shared types for Nike workshop realtime server (facilitator + teams).
 */

export type GameStatus = "lobby" | "active" | "paused" | "results" | "finished";

/** Which player round window is active (1 = Round 1 flow, 2 = Round 2 flow). */
export type WorkshopRound = 0 | 1 | 2;

/** Subset of client RoundOutcome we persist (JSON-serializable). */
export type RoundOutcomePayload = {
  label: string;
  subtitle: string;
  merchScore: number;
  salesScore: number;
  planningScore: number;
  supplyScore: number;
  systemScore: number;
  otif: number;
  peakInventory: number;
  capacityUtilization: number;
  bookingDollars: number;
  stockoutWeeks: number;
  prebuildWeeks: number;
};

/** Effective sales inputs at submission (JSON-safe). */
export type SalesEditSnapshot = {
  volume: number;
  month1: number;
  month2: number;
  month3: number;
};

export type Round1DecisionsPayload = {
  scenarioId: string;
  selectedSkuIds: string[];
  salesEdits: Record<string, SalesEditSnapshot>;
  planSeries: number[];
  peakCapacity: number;
  productionShift: number;
  callOff: "front" | "balanced" | "back";
};

export type Round2DecisionsPayload = {
  scenarioId: string;
  placements: Record<string, number>;
  salesEdits: Record<string, SalesEditSnapshot>;
  planSeries: number[];
  peakCapacity: number;
  buildShift: number;
};

export type TeamPublic = {
  teamId: number;
  teamName: string;
  tableNumber?: number;
  isClaimed: boolean;
  hasSubmittedRound1: boolean;
  hasSubmittedRound2: boolean;
  /** Latest submitted outcome per workshop round (if any). */
  round1Outcome?: RoundOutcomePayload;
  round2Outcome?: RoundOutcomePayload;
  /** Decision snapshots for facilitator deep-dive (optional). */
  round1Decisions?: Round1DecisionsPayload;
  round2Decisions?: Round2DecisionsPayload;
};

export type GameState = {
  status: GameStatus;
  currentRound: WorkshopRound;
  /** Seconds remaining for the current active/paused segment (0 when not timing). */
  timeRemaining: number;
  teamCount: number;
  roundDurationSeconds: number;
  teams: Record<number, TeamPublic>;
  startedAt: string | null;
};
