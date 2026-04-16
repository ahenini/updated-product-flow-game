import { DEFAULT_PARTNER_CALLOFF_SHAPES } from "@/data/partnerCalloffDefaults";
import type { PartnerCallOffShapes, PlanningChoice, RoundOutcome, SalesDefault, Sku } from "@/data/types";
import { MONTH_BUCKETS, NA_WEEK, WEEK_COUNT, WEEKS } from "./constants";
import {
  blendToHistorical,
  clamp,
  normalizeSeriesTotal,
  normalizeShares,
  smoothSeries,
  sum,
} from "./mathUtils";

export type SalesEdit = { volume: number; month1: number; month2: number; month3: number };
export type SalesEditMap = Record<string, Partial<SalesEdit>>;

export function defaultWeeklyUnits(sku: Sku, week: number, launchWeek: number) {
  if (launchWeek === NA_WEEK || week < launchWeek) return 0;
  const weeksFromLaunch = week - launchWeek;
  const launchWave = [1.45, 1.2, 1.05, 0.95, 0.86, 0.77, 0.69, 0.62, 0.56, 0.5, 0.45, 0.39, 0.34];
  const wave = launchWave[weeksFromLaunch] ?? 0.28;
  const base = 6 + sku.demand * 0.32;
  const trendLift = 1 + (sku.trend - 50) / 220;
  return Math.max(0, Math.round(base * wave * trendLift));
}

export function historicalWeeklyUnits(sku: Sku, week: number, launchWeek: number) {
  if (launchWeek === NA_WEEK || week < launchWeek) return 0;
  const weeksFromLaunch = week - launchWeek;
  const demandWave = [0.72, 0.95, 1.02, 1.04, 0.96, 0.88, 0.78, 0.67, 0.57, 0.49, 0.41, 0.34, 0.28];
  const wave = demandWave[weeksFromLaunch] ?? 0.22;
  const base = 5 + sku.demand * 0.26;
  const trendLift = 1 + (sku.trend - 50) / 260;
  return Math.max(0, Math.round(base * wave * trendLift));
}

export function buildDefaultSalesEdit(sku: Sku, launchWeek: number): SalesEdit {
  const baselineVolume = Math.round(
    sum(WEEKS.map((week) => defaultWeeklyUnits(sku, week, launchWeek))),
  );
  if (launchWeek <= 2) return { volume: Math.max(60, baselineVolume), month1: 52, month2: 30, month3: 18 };
  if (launchWeek <= 5) return { volume: Math.max(60, baselineVolume), month1: 34, month2: 42, month3: 24 };
  if (launchWeek <= 8) return { volume: Math.max(60, baselineVolume), month1: 18, month2: 38, month3: 44 };
  return { volume: Math.max(60, baselineVolume), month1: 8, month2: 28, month3: 64 };
}

/** M1=W1–4, M2=W5–8, M3=W9–13. Month is usable only if at least one week in the bucket is on/after launch. */
export function isMonthBucketAvailableForLaunch(monthIndex: number, launchWeek: number): boolean {
  if (launchWeek === NA_WEEK) return true;
  const bucket = MONTH_BUCKETS[monthIndex];
  return bucket.weeks.some((week) => week >= launchWeek);
}

/** Zero out shares for months before launch week, then renormalize to 100 across remaining sliders. */
export function clampSalesEditSharesForLaunch(edit: SalesEdit, launchWeek: number): SalesEdit {
  const m = [edit.month1, edit.month2, edit.month3].map((v, i) =>
    isMonthBucketAvailableForLaunch(i, launchWeek) ? v : 0,
  );
  const sumM = m[0] + m[1] + m[2];
  if (sumM <= 0) {
    const enabled: number[] = [];
    for (let i = 0; i < 3; i += 1) {
      if (isMonthBucketAvailableForLaunch(i, launchWeek)) enabled.push(i);
    }
    if (enabled.length === 0) return { ...edit, month1: 100, month2: 0, month3: 0 };
    const each = 100 / enabled.length;
    return {
      ...edit,
      month1: enabled.includes(0) ? each : 0,
      month2: enabled.includes(1) ? each : 0,
      month3: enabled.includes(2) ? each : 0,
    };
  }
  const scale = 100 / sumM;
  return {
    ...edit,
    month1: m[0] * scale,
    month2: m[1] * scale,
    month3: m[2] * scale,
  };
}

/** Alias: month mix percent points (sum 100 on eligible months, zeros elsewhere). */
export function renormalizeMonthMixShape(edit: SalesEdit, launchWeek: number): SalesEdit {
  return clampSalesEditSharesForLaunch(edit, launchWeek);
}

/**
 * User sets one month's mix % (0–100 of total); remainder splits across other eligible months
 * proportionally to their previous weights. Then clamps to valid launch buckets and sum 100.
 */
export function applyMonthMixDrag(
  edit: SalesEdit,
  launchWeek: number,
  dragIndex: 0 | 1 | 2,
  targetMixPercent: number,
): SalesEdit {
  const base = [edit.month1, edit.month2, edit.month3].map((v, i) =>
    isMonthBucketAvailableForLaunch(i, launchWeek) ? Math.max(0, v) : 0,
  );
  const avail = ([0, 1, 2] as const).filter((i) => isMonthBucketAvailableForLaunch(i, launchWeek));
  if (avail.length === 0) {
    return renormalizeMonthMixShape(edit, launchWeek);
  }
  if (avail.length === 1) {
    const i = avail[0];
    const m: [number, number, number] = [0, 0, 0];
    m[i] = 100;
    return renormalizeMonthMixShape({ ...edit, month1: m[0], month2: m[1], month3: m[2] }, launchWeek);
  }
  if (!isMonthBucketAvailableForLaunch(dragIndex, launchWeek)) {
    return renormalizeMonthMixShape(edit, launchWeek);
  }

  const t = Math.max(0, Math.min(100, targetMixPercent));
  const m: [number, number, number] = [...base] as [number, number, number];
  m[dragIndex] = t;
  const others = avail.filter((i) => i !== dragIndex);
  const rem = 100 - t;
  if (others.length === 1) {
    m[others[0]] = rem;
  } else {
    const prevOthersSum = others.reduce<number>((s, i) => s + base[i], 0);
    if (prevOthersSum <= 0) {
      const each = rem / others.length;
      others.forEach((i) => {
        m[i] = each;
      });
    } else {
      others.forEach((i) => {
        m[i] = (rem * base[i]) / prevOthersSum;
      });
    }
  }
  return renormalizeMonthMixShape({ ...edit, month1: m[0], month2: m[1], month3: m[2] }, launchWeek);
}

export function applyMonthMixKeyboard(
  edit: SalesEdit,
  launchWeek: number,
  index: 0 | 1 | 2,
  delta: number,
): SalesEdit {
  if (!isMonthBucketAvailableForLaunch(index, launchWeek)) return renormalizeMonthMixShape(edit, launchWeek);
  const cur = [edit.month1, edit.month2, edit.month3][index];
  return applyMonthMixDrag(edit, launchWeek, index, cur + delta);
}

export function distributeMonthUnitsToWeeks(monthUnits: number[], launchWeek: number) {
  const weekly = Array.from({ length: WEEK_COUNT }, () => 0);
  monthUnits.forEach((units, monthIndex) => {
    const bucket = MONTH_BUCKETS[monthIndex];
    const eligibleWeeks = bucket.weeks.filter((week) => week >= launchWeek);
    if (eligibleWeeks.length === 0) {
      return;
    }
    const weights = eligibleWeeks.map((_, index) => Math.max(0.45, 1.25 - index * 0.18));
    const totalWeight = sum(weights) || 1;
    eligibleWeeks.forEach((week, index) => {
      weekly[week - 1] += (units * weights[index]) / totalWeight;
    });
  });
  return weekly;
}

/**
 * Re-time weekly units using CSV-defined shape weights (`partner_calloff_shapes.csv` → scenario.partnerCallOffShapes).
 * Same total units as input; each week is scaled by shape weight then renormalized.
 */
export function reshapeWeeklyCallOff(
  units: number[],
  mode: "front" | "balanced" | "back",
  shapes: PartnerCallOffShapes = DEFAULT_PARTNER_CALLOFF_SHAPES,
): number[] {
  const n = units.length;
  const row = shapes[mode];
  const w = Array.from({ length: n }, (_, i) => {
    const v = row[i];
    return v !== undefined && v > 0 ? v : 1;
  });
  const tw = sum(w);
  if (tw <= 0) return [...units];
  const adjusted = units.map((u, i) => u * ((w[i] ?? 1) / (tw / Math.max(1, n))));
  return normalizeSeriesTotal(adjusted, sum(units));
}

/** Partner call-off aggregate volume as a share of the supply (demand) plan total. */
export const PARTNER_CALLOFF_TO_PLAN_RATIO = 0.9;

export type BuildTrueDemandOptions = {
  /** Supply plan total units; partner call-off is scaled to `planTotal * PARTNER_CALLOFF_TO_PLAN_RATIO`. */
  planTotal?: number;
};

/** Partner call-off curve after front/balanced/back shaping, optionally scaled to 90% of plan total. */
export function scalePartnerCallOffToPlan(
  partnerCallOffWeekly: number[],
  options?: BuildTrueDemandOptions,
): number[] {
  const baseTotal = sum(partnerCallOffWeekly);
  const targetTotal =
    options?.planTotal !== undefined && options.planTotal > 0
      ? options.planTotal * PARTNER_CALLOFF_TO_PLAN_RATIO
      : Math.max(baseTotal, 1);
  return normalizeSeriesTotal(partnerCallOffWeekly, targetTotal);
}

/** True demand for supply = weekly bookings run through partner call-off shaping, then plan scaling. */
export function trueDemandFromPartnerCallOff(
  bookingWeekly: number[],
  callOffMode: "front" | "balanced" | "back",
  options?: BuildTrueDemandOptions,
  shapes: PartnerCallOffShapes = DEFAULT_PARTNER_CALLOFF_SHAPES,
): number[] {
  const shaped = reshapeWeeklyCallOff(bookingWeekly, callOffMode, shapes);
  return scalePartnerCallOffToPlan(shaped, options);
}

export type SupplyChartRow = {
  label: string;
  plannedDemand: number;
  trueDemand: number;
  production: number;
  inventory: number;
  capacity: number;
};

export type SupplyModelResult = {
  otif: number;
  peakInventory: number;
  stockoutWeeks: number;
  capacityUtilization: number;
  prebuildUnits: number;
  inventorySeason: number[];
  chartData: SupplyChartRow[];
};

export function buildSupplyModel(
  demandPlan: number[],
  trueDemand: number[],
  capacity: number,
  buildShiftWeeks: number,
  /** `"true"`: OTIF vs partner call-off (default). `"planned"`: OTIF vs weekly plan. Inventory always uses partner call-off. */
  otifDemandBasis: "true" | "planned" = "true",
): SupplyModelResult {
  const prebuildLabels = Array.from({ length: buildShiftWeeks }, (_, index) => `B-${buildShiftWeeks - index}`);
  const seasonLabels = WEEKS.map((week) => `W${week}`);
  const labels = [...prebuildLabels, ...seasonLabels];
  const prebuildCount = buildShiftWeeks;
  const targetProduction = Array.from({ length: labels.length }, () => 0);
  const plannedDemandOnTimeline = Array.from({ length: labels.length }, () => 0);
  const trueDemandOnTimeline = Array.from({ length: labels.length }, () => 0);
  demandPlan.forEach((units, index) => {
    const timelineIndex = prebuildCount + index;
    plannedDemandOnTimeline[timelineIndex] = units;
    /** Latest feasible column is the same week as planned demand (T); earliest is T − lead. Keeps build bars aligned with the supply plan on the chart. */
    const earliest = Math.max(0, timelineIndex - buildShiftWeeks);
    const latest = Math.min(timelineIndex, labels.length - 1);
    const desiredProductionIndex = Math.max(earliest, latest);
    targetProduction[desiredProductionIndex] += units;
  });
  trueDemand.forEach((units, index) => {
    trueDemandOnTimeline[prebuildCount + index] = units;
  });
  /** Prefer producing as late as the timeline allows; push shortfall to earlier weeks when capacity binds. */
  const production: number[] = Array.from({ length: labels.length }, () => 0);
  let carry = 0;
  for (let i = labels.length - 1; i >= 0; i -= 1) {
    const load = targetProduction[i] + carry;
    const produced = Math.min(capacity, load);
    production[i] = produced;
    carry = load - produced;
  }
  let inventory = 0;
  let peakInventory = 0;
  let servedTotal = 0;
  let demandTotal = 0;
  let stockoutWeeks = 0;
  const inventorySeries = production.map((produced, index) => {
    inventory += produced;
    const planned = plannedDemandOnTimeline[index];
    const trueD = trueDemandOnTimeline[index];
    /** Physical shipments (inventory drawdown) always follow the true demand curve. */
    const shipTrue = Math.min(inventory, trueD);
    /** Planned OTIF credits up to plan but not more than physically shipped; true OTIF uses shipments only. */
    const servedOtif = otifDemandBasis === "planned" ? Math.min(shipTrue, planned) : shipTrue;
    const demandOtif = otifDemandBasis === "planned" ? planned : trueD;
    demandTotal += demandOtif;
    if (servedOtif + 0.01 < demandOtif && demandOtif > 0) stockoutWeeks += 1;
    inventory -= shipTrue;
    servedTotal += servedOtif;
    peakInventory = Math.max(peakInventory, inventory);
    return inventory;
  });
  const totalCapacityUsed = sum(production);
  const totalCapacityAvailable = capacity * labels.length;
  const otif = demandTotal > 0 ? (servedTotal / demandTotal) * 100 : 100;
  const capacityUtilization = totalCapacityAvailable > 0 ? (totalCapacityUsed / totalCapacityAvailable) * 100 : 0;
  const prebuildUnits = sum(production.slice(0, prebuildCount));
  const inventorySeason = inventorySeries.slice(prebuildCount, prebuildCount + WEEK_COUNT);
  const chartData: SupplyChartRow[] = labels.map((label, index) => ({
    label,
    plannedDemand: plannedDemandOnTimeline[index],
    trueDemand: trueDemandOnTimeline[index],
    production: production[index],
    inventory: inventorySeries[index],
    capacity,
  }));
  return { otif, peakInventory, stockoutWeeks, capacityUtilization, prebuildUnits, inventorySeason, chartData };
}

export type SalesRowComputed = {
  sku: Sku;
  launchWeek: number;
  edit: SalesEdit;
  shares: readonly [number, number, number];
  monthUnits: number[];
  monthlyDollars: number[];
  weeklyUnits: number[];
};

export function computeSalesRows(
  selectedSkus: Sku[],
  placements: Record<string, number>,
  salesEdits: SalesEditMap,
  salesDefaults: Map<string, SalesDefault>,
): SalesRowComputed[] {
  return selectedSkus.map((sku) => {
    const launchWeek = placements[sku.skuId] ?? sku.defaultLaunchWeek;
    const defaultsFromCsv = salesDefaults.get(sku.skuId);
    const baseDefaults = buildDefaultSalesEdit(sku, launchWeek);
    const csvOverride = defaultsFromCsv
      ? {
          volume: defaultsFromCsv.volume,
          month1: defaultsFromCsv.month1Pct,
          month2: defaultsFromCsv.month2Pct,
          month3: defaultsFromCsv.month3Pct,
        }
      : null;
    const editRaw = {
      ...baseDefaults,
      ...(csvOverride ?? {}),
      ...(salesEdits[sku.skuId] ?? {}),
    } as SalesEdit;
    const edit = clampSalesEditSharesForLaunch(editRaw, launchWeek);
    const [share1, share2, share3] = normalizeShares(edit.month1, edit.month2, edit.month3);
    const monthUnits = [share1 * edit.volume, share2 * edit.volume, share3 * edit.volume];
    const weeklyUnits = distributeMonthUnitsToWeeks(monthUnits, launchWeek);
    const monthlyDollars = monthUnits.map((units) => units * sku.wholesalePrice);
    return {
      sku,
      launchWeek,
      edit,
      shares: [share1, share2, share3] as const,
      monthUnits,
      monthlyDollars,
      weeklyUnits,
    };
  });
}

export function aggregateWeeklyBooking(salesRows: SalesRowComputed[]) {
  return WEEKS.map((_, index) => salesRows.reduce((t, row) => t + row.weeklyUnits[index], 0));
}

export function aggregateHistoricalDemand(selectedSkus: Sku[], placements: Record<string, number>, historicalBySku: Map<string, number[]>) {
  const weekly = Array.from({ length: WEEK_COUNT }, () => 0);
  selectedSkus.forEach((sku) => {
    const hist = historicalBySku.get(sku.skuId);
    const lw = placements[sku.skuId] ?? sku.defaultLaunchWeek;
    if (hist) {
      for (let i = 0; i < WEEK_COUNT; i++) {
        weekly[i] += hist[i] ?? 0;
      }
    } else {
      WEEKS.forEach((week, index) => {
        weekly[index] += historicalWeeklyUnits(sku, week, lw);
      });
    }
  });
  return weekly;
}

export function derivePlanFromChoice(
  booking: number[],
  historical: number[],
  choice: PlanningChoice,
): number[] {
  if (choice === "accept") return booking.map((v) => Math.round(v));
  if (choice === "partial") {
    const s = smoothSeries(booking, 35);
    return normalizeSeriesTotal(s, sum(booking)).map((v) => Math.round(v));
  }
  const s = smoothSeries(booking, 72);
  const b = blendToHistorical(s, historical, 18);
  return normalizeSeriesTotal(b, sum(booking)).map((v) => Math.round(v));
}

export function recommendedPlan(booking: number[], historical: number[]) {
  const s = smoothSeries(booking, 22);
  const blended = blendToHistorical(s, historical, 20);
  return normalizeSeriesTotal(blended, sum(booking)).map((v) => Math.round(v));
}

export function computeRoleScores(params: {
  salesRows: SalesRowComputed[];
  planSeries: number[];
  historical: number[];
  booking: number[];
  otif: number;
  peakInventory: number;
  capacityUtilization: number;
  selectedSkus: Sku[];
}) {
  const { salesRows, planSeries, historical, booking, otif, peakInventory, capacityUtilization, selectedSkus } =
    params;
  const merchScore = Math.round(
    selectedSkus.reduce((a, s) => a + s.trend, 0) / Math.max(1, selectedSkus.length),
  );
  const totalUnits = sum(salesRows.map((r) => r.edit.volume));
  const month1 = salesRows.reduce((a, r) => a + r.monthUnits[0], 0);
  const month1Share = totalUnits > 0 ? (month1 / totalUnits) * 100 : 0;
  const salesScore = clamp(Math.round(month1Share * 0.85 + Math.min(100, totalUnits / 50)), 0, 100);
  const planGap =
    planSeries.reduce((t, v, i) => t + Math.abs(v - historical[i]), 0) / Math.max(1, WEEK_COUNT);
  const bookGap =
    booking.reduce((t, v, i) => t + Math.abs(v - historical[i]), 0) / Math.max(1, WEEK_COUNT);
  const planningScore = clamp(Math.round(100 - planGap / 3 - bookGap / 8), 0, 100);
  const supplyScore = clamp(Math.round(otif * 0.65 + capacityUtilization * 0.2 - peakInventory / 120), 0, 100);
  const systemScore = clamp(
    Math.round(otif * 0.42 + (100 - Math.min(100, peakInventory / 8)) * 0.28 + planningScore * 0.18 + supplyScore * 0.12),
    0,
    100,
  );
  return { merchScore, salesScore, planningScore, supplyScore, systemScore };
}

function buildNarrative(
  out: {
    merchScore: number;
    salesScore: number;
    planningScore: number;
    supplyScore: number;
    otif: number;
    peakInventory: number;
    month1Share: number;
  },
  options?: { planMirrorsBookings?: boolean; otifVsBookings?: boolean },
): string[] {
  const planningLine =
    options?.planMirrorsBookings === true
      ? "Planning mirrors weekly bookings (no manual curve shaping)."
      : `Planning lands at a ${out.planningScore} alignment score versus historical actuals.`;
  const otifRef = options?.otifVsBookings === true ? "bookings" : "partner call-off";
  return [
    `Merch trend signal averages ${out.merchScore} across the selected assortment.`,
    `Sales front-loads about ${Math.round(out.month1Share)}% into month 1 given current sliders.`,
    planningLine,
    `Supply delivers ${Math.round(out.otif)}% OTIF vs ${otifRef} with peak inventory near ${Math.round(out.peakInventory)} units.`,
  ];
}

export function runSimulation(params: {
  selectedSkus: Sku[];
  placements: Record<string, number>;
  salesEdits: SalesEditMap;
  salesDefaults: Map<string, SalesDefault>;
  historicalBySku: Map<string, number[]>;
  planSeries: number[];
  peakCapacity: number;
  buildShiftWeeks: number;
  callOffMode?: "front" | "balanced" | "back";
  /** From `partner_calloff_shapes.csv`; defaults to built-in legacy shapes. */
  partnerCallOffShapes?: PartnerCallOffShapes;
  /** OTIF denominator: `"true"` = partner call-off (default); `"planned"` = weekly plan. Inventory always uses partner call-off. */
  otifDemandBasis?: "true" | "planned";
  /** Round 1: plan is fixed to bookings; boosts planning score narrative. */
  planMirrorsBookings?: boolean;
  label: string;
  subtitle: string;
}): RoundOutcome {
  const {
    selectedSkus,
    placements,
    salesEdits,
    salesDefaults,
    historicalBySku,
    planSeries,
    peakCapacity,
    buildShiftWeeks,
    callOffMode = "balanced",
    partnerCallOffShapes = DEFAULT_PARTNER_CALLOFF_SHAPES,
    otifDemandBasis = "true",
    planMirrorsBookings = false,
    label,
    subtitle,
  } = params;

  const salesRows = computeSalesRows(selectedSkus, placements, salesEdits, salesDefaults);
  let booking = aggregateWeeklyBooking(salesRows);
  booking = reshapeWeeklyCallOff(booking, callOffMode, partnerCallOffShapes);
  const historical = aggregateHistoricalDemand(selectedSkus, placements, historicalBySku);
  const totalDollars = salesRows.reduce((a, r) => a + sum(r.monthlyDollars), 0);
  const planTotal = sum(planSeries);
  const trueDemand = scalePartnerCallOffToPlan(booking, { planTotal });
  const supply = buildSupplyModel(
    planSeries,
    trueDemand,
    peakCapacity,
    buildShiftWeeks,
    otifDemandBasis,
  );
  const totalUnits = sum(salesRows.map((r) => r.edit.volume));
  const month1 = salesRows.reduce((a, r) => a + r.monthUnits[0], 0);
  const month1Share = totalUnits > 0 ? (month1 / totalUnits) * 100 : 0;
  let roles = computeRoleScores({
    salesRows,
    planSeries,
    historical,
    booking,
    otif: supply.otif,
    peakInventory: supply.peakInventory,
    capacityUtilization: supply.capacityUtilization,
    selectedSkus,
  });
  if (planMirrorsBookings) {
    roles = { ...roles, planningScore: 100 };
    roles = {
      ...roles,
      systemScore: clamp(
        Math.round(
          supply.otif * 0.42 +
            (100 - Math.min(100, supply.peakInventory / 8)) * 0.28 +
            100 * 0.18 +
            roles.supplyScore * 0.12,
        ),
        0,
        100,
      ),
    };
  }
  const narrative = buildNarrative(
    {
      ...roles,
      otif: supply.otif,
      peakInventory: supply.peakInventory,
      month1Share,
    },
    { planMirrorsBookings, otifVsBookings: otifDemandBasis === "planned" },
  );

  return {
    label,
    subtitle,
    merchScore: roles.merchScore,
    salesScore: roles.salesScore,
    planningScore: roles.planningScore,
    supplyScore: roles.supplyScore,
    systemScore: roles.systemScore,
    otif: supply.otif,
    peakInventory: supply.peakInventory,
    capacityUtilization: supply.capacityUtilization,
    peakCapacityUnits: peakCapacity,
    bookingDollars: totalDollars / 1_000_000,
    stockoutWeeks: supply.stockoutWeeks,
    prebuildWeeks: buildShiftWeeks,
    bookingCurve: [...booking],
    plannedCurve: [...planSeries],
    trueDemandCurve: [...trueDemand],
    inventoryCurve: supply.inventorySeason,
    narrative,
  };
}
