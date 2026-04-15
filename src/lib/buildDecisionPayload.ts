import type { NormalizedScenario } from "@/data/types";
import { ROUND1_LAUNCH_WEEK } from "@/simulation/constants";
import { buildDefaultSalesEdit, clampSalesEditSharesForLaunch, type SalesEdit } from "@/simulation/engine";
import type { Round1DecisionsPayload, Round2DecisionsPayload, SalesEditSnapshot } from "@/types/session";
import type { WorkshopState } from "@/store/workshopStore";

function toSnapshot(edit: SalesEdit): SalesEditSnapshot {
  return {
    volume: edit.volume,
    month1: edit.month1,
    month2: edit.month2,
    month3: edit.month3,
  };
}

export function buildRound1DecisionsPayload(
  scenario: NormalizedScenario,
  state: WorkshopState,
): Round1DecisionsPayload {
  const selectedSkuIds = [...state.round1SelectedIds];
  const salesEdits: Record<string, SalesEditSnapshot> = {};
  const lw = ROUND1_LAUNCH_WEEK;

  for (const id of selectedSkuIds) {
    const sku = scenario.skuById.get(id);
    if (!sku) continue;
    const base = buildDefaultSalesEdit(sku, lw);
    const merged = { ...base, ...state.round1SalesEdits[id] } as SalesEdit;
    const clamped = clampSalesEditSharesForLaunch(merged, lw);
    salesEdits[id] = toSnapshot(clamped);
  }

  return {
    scenarioId: scenario.config.scenarioId,
    selectedSkuIds,
    salesEdits,
    planSeries: [...state.round1PlanSeries],
    peakCapacity: state.round1PeakCapacity,
    productionShift: state.round1ProductionShift,
    callOff: state.round1CallOff,
  };
}

export function buildRound2DecisionsPayload(
  scenario: NormalizedScenario,
  state: WorkshopState,
): Round2DecisionsPayload {
  const placements = { ...state.round2Placements };
  const salesEdits: Record<string, SalesEditSnapshot> = {};

  for (const sku of scenario.skus) {
    const week = state.round2Placements[sku.skuId] ?? 0;
    if (week === 0) continue;
    const base = buildDefaultSalesEdit(sku, week);
    const merged = { ...base, ...state.round2SalesEdits[sku.skuId] } as SalesEdit;
    const clamped = clampSalesEditSharesForLaunch(merged, week);
    salesEdits[sku.skuId] = toSnapshot(clamped);
  }

  return {
    scenarioId: scenario.config.scenarioId,
    placements,
    salesEdits,
    planSeries: [...state.round2PlanSeries],
    peakCapacity: state.round2PeakCapacity,
    buildShift: state.round2BuildShift,
  };
}

/** Month index 0 | 1 | 2 → units for that calendar month bucket. */
export function monthVolumeUnits(s: SalesEditSnapshot, monthIndex: 0 | 1 | 2): number {
  const pct = monthIndex === 0 ? s.month1 : monthIndex === 1 ? s.month2 : s.month3;
  return (s.volume * pct) / 100;
}
