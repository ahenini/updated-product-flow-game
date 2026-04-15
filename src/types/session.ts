/** Mirrors backend sales edit snapshot. */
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

/** Mirrors backend `RoundOutcomePayload` / client `RoundOutcome` fields we sync. */
export type WorkshopOutcomePayload = {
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

export type ServerTeamPublic = {
  teamId: number;
  teamName: string;
  tableNumber?: number;
  isClaimed: boolean;
  hasSubmittedRound1: boolean;
  hasSubmittedRound2: boolean;
  round1Outcome?: WorkshopOutcomePayload;
  round2Outcome?: WorkshopOutcomePayload;
  round1Decisions?: Round1DecisionsPayload;
  round2Decisions?: Round2DecisionsPayload;
};

export type ServerGameStatus = "lobby" | "active" | "paused" | "results" | "finished";

export type ServerGameState = {
  status: ServerGameStatus;
  currentRound: 0 | 1 | 2;
  timeRemaining: number;
  teamCount: number;
  roundDurationSeconds: number;
  teams: Record<number, ServerTeamPublic>;
  startedAt: string | null;
};
