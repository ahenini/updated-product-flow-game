import type { NormalizedScenario, RoundOutcome, SalesEditMap, Sku } from "@/data/types";
import type { SalesEdit } from "@/simulation/engine";
import { runSimulation } from "@/simulation/engine";
import { NA_WEEK, ROUND1_LAUNCH_WEEK } from "@/simulation/constants";
import { computeMerchPortfolioBreakdown, type MerchPortfolioBreakdown } from "@/simulation/merchPortfolioMetrics";
import type { Round1DecisionsPayload, Round2DecisionsPayload, SalesEditSnapshot } from "@/types/session";

function placementsRound1(selectedIds: string[], skuById: Map<string, Sku>) {
  const p: Record<string, number> = {};
  for (const id of selectedIds) {
    const sku = skuById.get(id);
    if (sku) p[id] = ROUND1_LAUNCH_WEEK;
  }
  return p;
}

function snapshotToSalesEdit(s: SalesEditSnapshot): SalesEdit {
  return {
    volume: s.volume,
    month1: s.month1,
    month2: s.month2,
    month3: s.month3,
  };
}

function round1SalesMapFromPayload(d: Round1DecisionsPayload): SalesEditMap {
  const m: SalesEditMap = {};
  for (const [id, snap] of Object.entries(d.salesEdits)) {
    m[id] = snapshotToSalesEdit(snap);
  }
  return m;
}

function round2SalesMapFromPayload(d: Round2DecisionsPayload): SalesEditMap {
  const m: SalesEditMap = {};
  for (const [id, snap] of Object.entries(d.salesEdits)) {
    m[id] = snapshotToSalesEdit(snap);
  }
  return m;
}

export type ReconstructRound1Ok = {
  ok: true;
  outcome: RoundOutcome;
  merchPortfolio: MerchPortfolioBreakdown;
};

export type ReconstructRound1Fail = { ok: false; error: string };

export type ReconstructRound1Result = ReconstructRound1Ok | ReconstructRound1Fail;

export function reconstructRound1Outcome(
  scenario: NormalizedScenario,
  d: Round1DecisionsPayload,
): ReconstructRound1Result {
  if (d.scenarioId !== scenario.config.scenarioId) {
    return {
      ok: false,
      error: "Saved team decisions are for a different scenario than the one loaded in this browser.",
    };
  }
  if (d.selectedSkuIds.length === 0) {
    return { ok: false, error: "No SKUs in this team's saved Round 1 decisions." };
  }

  const selected = d.selectedSkuIds
    .map((id) => scenario.skuById.get(id))
    .filter((x): x is Sku => x != null);
  if (selected.length === 0) {
    return { ok: false, error: "Could not resolve SKUs from saved Round 1 decisions." };
  }

  const placements = placementsRound1(d.selectedSkuIds, scenario.skuById);
  const salesEdits = round1SalesMapFromPayload(d);
  const buildWeeks = scenario.config.startingBuildWeek + d.productionShift;

  const outcome = runSimulation({
    selectedSkus: selected,
    placements,
    salesEdits,
    salesDefaults: scenario.salesDefaults,
    historicalBySku: scenario.historicalBySku,
    planSeries: d.planSeries,
    peakCapacity: d.peakCapacity,
    buildShiftWeeks: buildWeeks,
    callOffMode: d.callOff,
    partnerCallOffShapes: scenario.partnerCallOffShapes,
    otifDemandBasis: "true",
    planMirrorsBookings: true,
    label: "Round 1",
    subtitle: "Sequential role optimization",
  });

  const merchPortfolio = computeMerchPortfolioBreakdown(selected, scenario.skus);
  return { ok: true, outcome, merchPortfolio };
}

export type ReconstructRound2Ok = { ok: true; outcome: RoundOutcome };
export type ReconstructRound2Fail = { ok: false; error: string };
export type ReconstructRound2Result = ReconstructRound2Ok | ReconstructRound2Fail;

export function reconstructRound2Outcome(
  scenario: NormalizedScenario,
  d: Round2DecisionsPayload,
): ReconstructRound2Result {
  if (d.scenarioId !== scenario.config.scenarioId) {
    return {
      ok: false,
      error: "Saved team decisions are for a different scenario than the one loaded in this browser.",
    };
  }

  const selected = scenario.skus.filter((sku) => (d.placements[sku.skuId] ?? 0) !== NA_WEEK);
  if (selected.length === 0) {
    return { ok: false, error: "No in-play SKUs in this team's saved Round 2 decisions." };
  }

  const outcome = runSimulation({
    selectedSkus: selected,
    placements: d.placements,
    salesEdits: round2SalesMapFromPayload(d),
    salesDefaults: scenario.salesDefaults,
    historicalBySku: scenario.historicalBySku,
    planSeries: d.planSeries,
    peakCapacity: d.peakCapacity,
    buildShiftWeeks: d.buildShift,
    callOffMode: "balanced",
    partnerCallOffShapes: scenario.partnerCallOffShapes,
    label: "Round 2",
    subtitle: "Integrated system design",
  });

  return { ok: true, outcome };
}
