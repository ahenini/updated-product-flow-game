import type { CallOffMode, NormalizedScenario, PlacementMap, RoundOutcome, SalesEditMap, Sku } from "@/data/types";
import type { SalesEdit } from "@/simulation/engine";
import {
  aggregateHistoricalDemand,
  aggregateWeeklyBooking,
  buildDefaultSalesEdit,
  clampSalesEditSharesForLaunch,
  computeSalesRows,
  recommendedPlan,
  renormalizeMonthMixShape,
  runSimulation,
} from "@/simulation/engine";
import { ROUND1_LAUNCH_WEEK } from "@/simulation/constants";
import { create } from "zustand";

function placementsRound1(selectedIds: string[], skuById: Map<string, Sku>): PlacementMap {
  const p: PlacementMap = {};
  for (const id of selectedIds) {
    const sku = skuById.get(id);
    if (sku) p[id] = ROUND1_LAUNCH_WEEK;
  }
  return p;
}

function initialRound2Placements(scenario: NormalizedScenario): PlacementMap {
  const p: PlacementMap = {};
  for (const sku of scenario.skus) {
    p[sku.skuId] = sku.preselectedRound2 ? sku.defaultLaunchWeek : 0;
  }
  return p;
}

function pickInitialRound1Skus(scenario: NormalizedScenario): string[] {
  const pre = scenario.skus.filter((s) => s.preselectedRound1).map((s) => s.skuId);
  if (pre.length >= 20) return pre.slice(0, 20);
  const rest = scenario.skus.map((s) => s.skuId).filter((id) => !pre.includes(id));
  return [...pre, ...rest].slice(0, 20);
}

export type WorkshopState = {
  scenario: NormalizedScenario | null;
  loadWarnings: string[];

  round1Step: 1 | 2 | 3 | 4 | 5;
  round1SelectedIds: string[];
  round1SalesEdits: SalesEditMap;
  round1PlanSeries: number[];
  round1PeakCapacity: number;
  round1ProductionShift: number;
  round1CallOff: CallOffMode;

  round2Placements: PlacementMap;
  round2SalesEdits: SalesEditMap;
  round2PlanSeries: number[];
  round2PeakCapacity: number;
  round2BuildShift: number;

  outcomes: { round1?: RoundOutcome; round2?: RoundOutcome };

  setScenario: (s: NormalizedScenario, warnings: string[]) => void;
  setRound1Step: (step: 1 | 2 | 3 | 4 | 5) => void;
  toggleRound1Sku: (id: string) => void;
  setRound1SalesField: (skuId: string, field: keyof import("@/simulation/engine").SalesEdit, value: number) => void;
  setRound1SalesMix: (skuId: string, month1: number, month2: number, month3: number) => void;
  setRound1PlanSeries: (series: number[]) => void;
  setRound1PeakCapacity: (n: number) => void;
  setRound1ProductionShift: (n: number) => void;
  setRound1CallOff: (m: CallOffMode) => void;
  /** Weekly plan always mirrors bookings for Round 1. */
  syncRound1PlanToBookings: () => void;

  setRound2Placement: (skuId: string, week: number) => void;
  setRound2SalesField: (skuId: string, field: keyof import("@/simulation/engine").SalesEdit, value: number) => void;
  /** Batch month mix (percent points summing to 100 on eligible months); renormalizes for launch week. */
  setRound2SalesMix: (skuId: string, month1: number, month2: number, month3: number) => void;
  clearRound2SalesOverride: (skuId: string) => void;
  setRound2PlanSeries: (series: number[]) => void;
  setRound2PlanWeek: (index: number, value: number) => void;
  setRound2PeakCapacity: (n: number) => void;
  setRound2BuildShift: (n: number) => void;
  seedRound2PlanIfEmpty: () => void;

  finalizeRound1: () => void;
  finalizeRound2: () => void;
};

export const useWorkshopStore = create<WorkshopState>((set, get) => ({
  scenario: null,
  loadWarnings: [],

  round1Step: 1,
  round1SelectedIds: [],
  round1SalesEdits: {},
  round1PlanSeries: Array.from({ length: 13 }, () => 0),
  round1PeakCapacity: 290,
  round1ProductionShift: 0,
  round1CallOff: "balanced",

  round2Placements: {},
  round2SalesEdits: {},
  round2PlanSeries: Array.from({ length: 13 }, () => 0),
  round2PeakCapacity: 290,
  round2BuildShift: 12,

  outcomes: {},

  setScenario: (scenario, loadWarnings) => {
    const selected = pickInitialRound1Skus(scenario);
    const r2 = initialRound2Placements(scenario);
    set({
      scenario,
      loadWarnings,
      round1SelectedIds: selected,
      round1PeakCapacity: scenario.config.peakCapacity,
      round2PeakCapacity: scenario.config.peakCapacity,
      round2BuildShift: scenario.config.startingBuildWeek,
      round2Placements: r2,
      round1SalesEdits: {},
      round2SalesEdits: {},
      round1PlanSeries: Array.from({ length: 13 }, () => 0),
      round2PlanSeries: scenario.planningSeed
        ? [...scenario.planningSeed]
        : Array.from({ length: 13 }, () => 0),
      outcomes: {},
      round1Step: 1,
    });
    queueMicrotask(() => get().syncRound1PlanToBookings());
    queueMicrotask(() => get().seedRound2PlanIfEmpty());
  },

  setRound1Step: (round1Step) => set({ round1Step }),

  toggleRound1Sku: (id) => {
    set((s) => {
      const sc = s.scenario;
      const max = sc ? sc.skus.length : 0;
      const next = new Set(s.round1SelectedIds);
      if (next.has(id)) next.delete(id);
      else if (max > 0 && next.size < max) next.add(id);
      return { round1SelectedIds: [...next] };
    });
    queueMicrotask(() => get().syncRound1PlanToBookings());
  },

  setRound1SalesField: (skuId, field, value) => {
    set((state) => ({
      round1SalesEdits: {
        ...state.round1SalesEdits,
        [skuId]: { ...state.round1SalesEdits[skuId], [field]: value },
      },
    }));
    queueMicrotask(() => get().syncRound1PlanToBookings());
  },

  setRound1SalesMix: (skuId, month1, month2, month3) => {
    set((state) => {
      const sc = state.scenario;
      const sku = sc?.skuById.get(skuId);
      const launchWeek = ROUND1_LAUNCH_WEEK;
      const base = sku
        ? buildDefaultSalesEdit(sku, launchWeek)
        : ({ volume: 0, month1: 34, month2: 33, month3: 33 } as SalesEdit);
      const merged = {
        ...base,
        ...state.round1SalesEdits[skuId],
        month1,
        month2,
        month3,
      } as SalesEdit;
      const clamped = renormalizeMonthMixShape(merged, launchWeek);
      return {
        round1SalesEdits: {
          ...state.round1SalesEdits,
          [skuId]: {
            ...state.round1SalesEdits[skuId],
            volume: clamped.volume,
            month1: clamped.month1,
            month2: clamped.month2,
            month3: clamped.month3,
          },
        },
      };
    });
    queueMicrotask(() => get().syncRound1PlanToBookings());
  },

  setRound1PlanSeries: (round1PlanSeries) => set({ round1PlanSeries }),

  setRound1PeakCapacity: (round1PeakCapacity) => set({ round1PeakCapacity }),
  setRound1ProductionShift: (round1ProductionShift) => set({ round1ProductionShift }),
  setRound1CallOff: (round1CallOff) => set({ round1CallOff }),

  syncRound1PlanToBookings: () => {
    const state = get();
    const sc = state.scenario;
    if (!sc) return;
    const selected = state.round1SelectedIds
      .map((id) => sc.skuById.get(id))
      .filter((x): x is Sku => x != null);
    const placements = placementsRound1(state.round1SelectedIds, sc.skuById);
    const rows = computeSalesRows(selected, placements, state.round1SalesEdits, sc.salesDefaults);
    const booking = aggregateWeeklyBooking(rows);
    set({ round1PlanSeries: booking.map((v) => Math.round(v)) });
  },

  setRound2Placement: (skuId, week) =>
    set((s) => {
      const nextPlacements = { ...s.round2Placements, [skuId]: week };
      const sc = s.scenario;
      const sku = sc?.skuById.get(skuId);
      if (!sc || !sku) return { round2Placements: nextPlacements };
      const merged = { ...buildDefaultSalesEdit(sku, week), ...s.round2SalesEdits[skuId] } as SalesEdit;
      const clamped = clampSalesEditSharesForLaunch(merged, week);
      return {
        round2Placements: nextPlacements,
        round2SalesEdits: {
          ...s.round2SalesEdits,
          [skuId]: {
            ...s.round2SalesEdits[skuId],
            month1: clamped.month1,
            month2: clamped.month2,
            month3: clamped.month3,
          },
        },
      };
    }),

  setRound2SalesField: (skuId, field, value) =>
    set((state) => {
      const sc = state.scenario;
      const sku = sc?.skuById.get(skuId);
      const launchWeek = sku ? (state.round2Placements[skuId] ?? sku.defaultLaunchWeek) : 1;
      const base = sku ? buildDefaultSalesEdit(sku, launchWeek) : ({ volume: 0, month1: 34, month2: 33, month3: 33 } as SalesEdit);
      const merged = {
        ...base,
        ...state.round2SalesEdits[skuId],
        [field]: Math.max(0, value),
      } as SalesEdit;
      const clamped = clampSalesEditSharesForLaunch(merged, launchWeek);
      return {
        round2SalesEdits: {
          ...state.round2SalesEdits,
          [skuId]: {
            ...state.round2SalesEdits[skuId],
            volume: clamped.volume,
            month1: clamped.month1,
            month2: clamped.month2,
            month3: clamped.month3,
          },
        },
      };
    }),

  setRound2SalesMix: (skuId, month1, month2, month3) =>
    set((state) => {
      const sc = state.scenario;
      const sku = sc?.skuById.get(skuId);
      const launchWeek = sku ? (state.round2Placements[skuId] ?? sku.defaultLaunchWeek) : 1;
      const base = sku ? buildDefaultSalesEdit(sku, launchWeek) : ({ volume: 0, month1: 34, month2: 33, month3: 33 } as SalesEdit);
      const merged = {
        ...base,
        ...state.round2SalesEdits[skuId],
        month1,
        month2,
        month3,
      } as SalesEdit;
      const clamped = renormalizeMonthMixShape(merged, launchWeek);
      return {
        round2SalesEdits: {
          ...state.round2SalesEdits,
          [skuId]: {
            ...state.round2SalesEdits[skuId],
            volume: clamped.volume,
            month1: clamped.month1,
            month2: clamped.month2,
            month3: clamped.month3,
          },
        },
      };
    }),

  clearRound2SalesOverride: (skuId) =>
    set((state) => {
      const next = { ...state.round2SalesEdits };
      delete next[skuId];
      return { round2SalesEdits: next };
    }),

  setRound2PlanSeries: (round2PlanSeries) => set({ round2PlanSeries }),

  setRound2PlanWeek: (index, value) =>
    set((s) => ({
      round2PlanSeries: s.round2PlanSeries.map((v, i) => (i === index ? value : v)),
    })),

  setRound2PeakCapacity: (round2PeakCapacity) => set({ round2PeakCapacity }),
  setRound2BuildShift: (round2BuildShift) => set({ round2BuildShift }),

  seedRound2PlanIfEmpty: () => {
    const state = get();
    const sc = state.scenario;
    if (!sc) return;
    if (state.round2PlanSeries.some((v) => v !== 0)) return;
    const selected = sc.skus.filter((sku) => (state.round2Placements[sku.skuId] ?? 0) !== 0);
    const rows = computeSalesRows(selected, state.round2Placements, state.round2SalesEdits, sc.salesDefaults);
    const booking = aggregateWeeklyBooking(rows);
    const historical = aggregateHistoricalDemand(selected, state.round2Placements, sc.historicalBySku);
    const plan = recommendedPlan(booking, historical);
    set({ round2PlanSeries: plan });
  },

  finalizeRound1: () => {
    get().syncRound1PlanToBookings();
    const state = get();
    const sc = state.scenario;
    if (!sc) return;
    const selected = state.round1SelectedIds
      .map((id) => sc.skuById.get(id))
      .filter((x): x is Sku => x != null);
    const placements = placementsRound1(state.round1SelectedIds, sc.skuById);
    const buildWeeks = sc.config.startingBuildWeek + state.round1ProductionShift;
    const outcome = runSimulation({
      selectedSkus: selected,
      placements,
      salesEdits: state.round1SalesEdits,
      salesDefaults: sc.salesDefaults,
      historicalBySku: sc.historicalBySku,
      planSeries: state.round1PlanSeries,
      peakCapacity: state.round1PeakCapacity,
      buildShiftWeeks: buildWeeks,
      callOffMode: state.round1CallOff,
      partnerCallOffShapes: sc.partnerCallOffShapes,
      otifDemandBasis: "true",
      planMirrorsBookings: true,
      label: "Round 1",
      subtitle: "Sequential role optimization",
    });
    set({ outcomes: { ...state.outcomes, round1: outcome } });
  },

  finalizeRound2: () => {
    const state = get();
    const sc = state.scenario;
    if (!sc) return;
    const selected = sc.skus.filter((sku) => (state.round2Placements[sku.skuId] ?? 0) !== 0);
    const outcome = runSimulation({
      selectedSkus: selected,
      placements: state.round2Placements,
      salesEdits: state.round2SalesEdits,
      salesDefaults: sc.salesDefaults,
      historicalBySku: sc.historicalBySku,
      planSeries: state.round2PlanSeries,
      peakCapacity: state.round2PeakCapacity,
      buildShiftWeeks: state.round2BuildShift,
      callOffMode: "balanced",
      partnerCallOffShapes: sc.partnerCallOffShapes,
      label: "Round 2",
      subtitle: "Integrated system design",
    });
    set({ outcomes: { ...state.outcomes, round2: outcome } });
  },
}));
