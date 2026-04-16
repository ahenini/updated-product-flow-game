export type TrendTone = "emerald" | "blue" | "amber" | "rose";

export type Sku = {
  skuId: string;
  name: string;
  segment: string;
  trend: number;
  demand: number;
  wholesalePrice: number;
  heroColor: string;
  emoji: string;
  imageUrl: string;
  defaultLaunchWeek: number;
  preselectedRound1: boolean;
  preselectedRound2: boolean;
  /** When true, treated as carryover; when false, new. */
  isCarryover: boolean;
  hiddenPartnerPreference: number;
};

export type ScenarioConfig = {
  scenarioId: string;
  seasonWeeks: number;
  month1Weeks: number;
  month2Weeks: number;
  month3Weeks: number;
  peakCapacity: number;
  startingBuildWeek: number;
  currency: string;
};

export type SalesDefault = {
  skuId: string;
  volume: number;
  month1Pct: number;
  month2Pct: number;
  month3Pct: number;
};

export type ComparisonSnapshotRow = {
  roundId: "round1" | "round2";
  systemScore: number;
  otif: number;
  peakInventory: number;
  capacityUtilization: number;
  /** Peak capacity (units per week) when present in CSV; else fallback to scenario config. */
  peakCapacityUnits?: number;
  bookingDollars: number;
  stockoutWeeks: number;
  prebuildWeeks: number;
};

export type ComparisonCurveRow = {
  roundId: "round1" | "round2";
  week: number;
  bookingUnits: number;
  plannedUnits: number;
  trueDemandUnits: number;
  inventoryUnits: number;
};

export type CallOffMode = "front" | "balanced" | "back";

/** Relative weekly weights for `reshapeWeeklyCallOff` (one positive weight per season week). */
export type PartnerCallOffShapes = Record<CallOffMode, readonly number[]>;

export type NormalizedScenario = {
  config: ScenarioConfig;
  skus: Sku[];
  skuById: Map<string, Sku>;
  marketPulse: { order: number; message: string }[];
  trendPills: { label: string; tone: TrendTone }[];
  partnerComments: { order: number; comment: string }[];
  salesDefaults: Map<string, SalesDefault>;
  historicalBySku: Map<string, number[]>;
  planningSeed: number[] | null;
  comparisonSnapshot: Map<string, ComparisonSnapshotRow>;
  comparisonCurves: Map<string, ComparisonCurveRow[]>;
  /** Weekly relative weights per partner call-off mode (from `partner_calloff_shapes.csv`). */
  partnerCallOffShapes: PartnerCallOffShapes;
};

export type RoundOutcome = {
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
  /** Peak network capacity (units per week) from the supply slider. */
  peakCapacityUnits: number;
  bookingDollars: number;
  stockoutWeeks: number;
  prebuildWeeks: number;
  bookingCurve: number[];
  plannedCurve: number[];
  trueDemandCurve: number[];
  inventoryCurve: number[];
  narrative: string[];
};

export type SalesEdit = { volume: number; month1: number; month2: number; month3: number };
export type SalesEditMap = Record<string, Partial<SalesEdit>>;
export type PlacementMap = Record<string, number>;

export type PlanningChoice = "accept" | "partial" | "smooth";
