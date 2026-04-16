import {
  comparisonCurveRowSchema,
  comparisonSnapshotRowSchema,
  historicalDemandRowSchema,
  marketPulseRowSchema,
  partnerCalloffShapeRowSchema,
  partnerCommentRowSchema,
  planningSeedRowSchema,
  salesDefaultRowSchema,
  scenarioConfigRowSchema,
  skuRowSchema,
  trendPillRowSchema,
} from "./schema";
import { cloneDefaultPartnerCallOffShapes, mergePartnerCallOffShapes } from "./partnerCalloffDefaults";
import type {
  ComparisonCurveRow,
  ComparisonSnapshotRow,
  NormalizedScenario,
  PartnerCallOffShapes,
  SalesDefault,
  ScenarioConfig,
  Sku,
  TrendTone,
} from "./types";

export type NormalizeResult =
  | { ok: true; scenario: NormalizedScenario; warnings: string[] }
  | { ok: false; errors: string[] };

function shapeVectorFromPartnerCalloffRow(
  row: {
    w1: number;
    w2: number;
    w3: number;
    w4: number;
    w5: number;
    w6: number;
    w7: number;
    w8: number;
    w9: number;
    w10: number;
    w11: number;
    w12: number;
    w13: number;
  },
  seasonWeeks: number,
): number[] {
  const full = [
    row.w1,
    row.w2,
    row.w3,
    row.w4,
    row.w5,
    row.w6,
    row.w7,
    row.w8,
    row.w9,
    row.w10,
    row.w11,
    row.w12,
    row.w13,
  ];
  if (seasonWeeks <= full.length) return full.slice(0, seasonWeeks);
  return [...full, ...Array.from({ length: seasonWeeks - full.length }, () => 1)];
}

function normalizeMonthPercents(m1: number, m2: number, m3: number): [number, number, number] {
  const t = m1 + m2 + m3;
  if (t <= 0) return [33.33, 33.33, 33.34];
  return [(m1 / t) * 100, (m2 / t) * 100, (m3 / t) * 100];
}

export function normalizeScenario(
  raw: {
    scenario_config: unknown[];
    skus: unknown[];
    market_pulse: unknown[];
    trend_pills: unknown[];
    partner_comments: unknown[];
    sales_defaults: unknown[];
    historical_demand: unknown[];
    planning_seed?: unknown[];
    comparison_snapshot?: unknown[];
    comparison_curves?: unknown[];
    partner_calloff_shapes?: unknown[];
  },
  seasonWeeks: number,
): NormalizeResult {
  const errors: string[] = [];

  if (!raw.scenario_config?.length) {
    return { ok: false, errors: ["scenario_config.csv is missing or empty."] };
  }
  const cfgParsed = scenarioConfigRowSchema.safeParse(raw.scenario_config[0]);
  if (!cfgParsed.success) {
    return { ok: false, errors: [`scenario_config: ${cfgParsed.error.message}`] };
  }
  const c = cfgParsed.data;

  const config: ScenarioConfig = {
    scenarioId: c.scenario_id,
    seasonWeeks: c.season_weeks,
    month1Weeks: c.month1_weeks,
    month2Weeks: c.month2_weeks,
    month3Weeks: c.month3_weeks,
    peakCapacity: c.peak_capacity,
    startingBuildWeek: c.starting_build_week,
    currency: c.currency,
  };

  const skuIds = new Set<string>();
  const skus: Sku[] = [];
  for (let i = 0; i < raw.skus.length; i++) {
    const p = skuRowSchema.safeParse(raw.skus[i]);
    if (!p.success) {
      errors.push(`skus row ${i + 1}: ${p.error.message}`);
      continue;
    }
    const row = p.data;
    if (skuIds.has(row.sku_id)) errors.push(`Duplicate sku_id: ${row.sku_id}`);
    skuIds.add(row.sku_id);
    skus.push({
      skuId: row.sku_id,
      name: row.name,
      segment: row.segment,
      trend: row.trend,
      demand: row.demand,
      wholesalePrice: row.wholesale_price,
      heroColor: row.hero_color,
      emoji: row.emoji,
      imageUrl: row.image_url ?? "",
      defaultLaunchWeek: row.default_launch_week,
      preselectedRound1: row.preselected_round1,
      preselectedRound2: row.preselected_round2,
      isCarryover: row.is_carryover,
      hiddenPartnerPreference: row.hidden_partner_preference,
    });
  }
  if (!skus.length) errors.push("No valid SKUs loaded.");

  const marketPulse = raw.market_pulse
    .map((row, i) => {
      const p = marketPulseRowSchema.safeParse(row);
      if (!p.success) {
        errors.push(`market_pulse row ${i + 1}: ${p.error.message}`);
        return null;
      }
      return { order: p.data.order, message: p.data.message };
    })
    .filter((x): x is { order: number; message: string } => x != null)
    .sort((a, b) => a.order - b.order);

  const trendPills = raw.trend_pills
    .map((row, i) => {
      const p = trendPillRowSchema.safeParse(row);
      if (!p.success) {
        errors.push(`trend_pills row ${i + 1}: ${p.error.message}`);
        return null;
      }
      return { label: p.data.label, tone: p.data.tone as TrendTone };
    })
    .filter((x): x is { label: string; tone: TrendTone } => x != null);

  const partnerComments = raw.partner_comments
    .map((row, i) => {
      const p = partnerCommentRowSchema.safeParse(row);
      if (!p.success) {
        errors.push(`partner_comments row ${i + 1}: ${p.error.message}`);
        return null;
      }
      return { order: p.data.order, comment: p.data.comment };
    })
    .filter((x): x is { order: number; comment: string } => x != null)
    .sort((a, b) => a.order - b.order);

  const salesDefaults = new Map<string, SalesDefault>();
  for (let i = 0; i < raw.sales_defaults.length; i++) {
    const p = salesDefaultRowSchema.safeParse(raw.sales_defaults[i]);
    if (!p.success) {
      errors.push(`sales_defaults row ${i + 1}: ${p.error.message}`);
      continue;
    }
    const row = p.data;
    const [month1Pct, month2Pct, month3Pct] = normalizeMonthPercents(
      row.month1_pct,
      row.month2_pct,
      row.month3_pct,
    );
    salesDefaults.set(row.sku_id, {
      skuId: row.sku_id,
      volume: row.volume,
      month1Pct,
      month2Pct,
      month3Pct,
    });
  }

  const historicalBySku = new Map<string, number[]>();
  for (let i = 0; i < raw.historical_demand.length; i++) {
    const p = historicalDemandRowSchema.safeParse(raw.historical_demand[i]);
    if (!p.success) {
      errors.push(`historical_demand row ${i + 1}: ${p.error.message}`);
      continue;
    }
    const row = p.data;
    if (row.week < 1 || row.week > seasonWeeks) {
      errors.push(`historical_demand: week ${row.week} out of range for season ${seasonWeeks}`);
      continue;
    }
    const arr = historicalBySku.get(row.sku_id) ?? Array.from({ length: seasonWeeks }, () => 0);
    arr[row.week - 1] = row.units;
    historicalBySku.set(row.sku_id, arr);
  }

  let planningSeed: number[] | null = null;
  if (raw.planning_seed?.length) {
    const seed = Array.from({ length: seasonWeeks }, () => 0);
    let any = false;
    for (let i = 0; i < raw.planning_seed.length; i++) {
      const p = planningSeedRowSchema.safeParse(raw.planning_seed[i]);
      if (!p.success) {
        errors.push(`planning_seed row ${i + 1}: ${p.error.message}`);
        continue;
      }
      if (p.data.week >= 1 && p.data.week <= seasonWeeks) {
        seed[p.data.week - 1] = p.data.planned_units;
        any = true;
      }
    }
    if (any) planningSeed = seed;
  }

  const comparisonSnapshot = new Map<string, ComparisonSnapshotRow>();
  if (raw.comparison_snapshot?.length) {
    for (let i = 0; i < raw.comparison_snapshot.length; i++) {
      const p = comparisonSnapshotRowSchema.safeParse(raw.comparison_snapshot[i]);
      if (!p.success) {
        errors.push(`comparison_snapshot row ${i + 1}: ${p.error.message}`);
        continue;
      }
      const row = p.data;
      comparisonSnapshot.set(row.round_id, {
        roundId: row.round_id,
        systemScore: row.system_score,
        otif: row.otif,
        peakInventory: row.peak_inventory,
        capacityUtilization: row.capacity_utilization,
        peakCapacityUnits: row.peak_capacity,
        bookingDollars: row.booking_dollars,
        stockoutWeeks: row.stockout_weeks,
        prebuildWeeks: row.prebuild_weeks,
      });
    }
  }

  const partialShapes: Partial<PartnerCallOffShapes> = {};
  if (raw.partner_calloff_shapes?.length) {
    for (let i = 0; i < raw.partner_calloff_shapes.length; i++) {
      const p = partnerCalloffShapeRowSchema.safeParse(raw.partner_calloff_shapes[i]);
      if (!p.success) {
        errors.push(`partner_calloff_shapes row ${i + 1}: ${p.error.message}`);
        continue;
      }
      const row = p.data;
      partialShapes[row.mode] = shapeVectorFromPartnerCalloffRow(row, seasonWeeks);
    }
  }
  const partnerCallOffShapes: PartnerCallOffShapes = mergePartnerCallOffShapes(
    partialShapes,
    cloneDefaultPartnerCallOffShapes(),
  );

  const comparisonCurves = new Map<string, ComparisonCurveRow[]>();
  if (raw.comparison_curves?.length) {
    const byRound = new Map<string, ComparisonCurveRow[]>();
    for (let i = 0; i < raw.comparison_curves.length; i++) {
      const p = comparisonCurveRowSchema.safeParse(raw.comparison_curves[i]);
      if (!p.success) {
        errors.push(`comparison_curves row ${i + 1}: ${p.error.message}`);
        continue;
      }
      const row = p.data;
      const entry: ComparisonCurveRow = {
        roundId: row.round_id,
        week: row.week,
        bookingUnits: row.booking_units,
        plannedUnits: row.planned_units,
        trueDemandUnits: row.true_demand_units,
        inventoryUnits: row.inventory_units,
      };
      const list = byRound.get(row.round_id) ?? [];
      list.push(entry);
      byRound.set(row.round_id, list);
    }
    for (const [k, list] of byRound) {
      list.sort((a, b) => a.week - b.week);
      comparisonCurves.set(k, list);
    }
  }

  const skuById = new Map(skus.map((s) => [s.skuId, s]));

  if (!skus.length) return { ok: false, errors: errors.length ? errors : ["No valid SKUs."] };

  const scenario: NormalizedScenario = {
    config,
    skus,
    skuById,
    marketPulse,
    trendPills,
    partnerComments,
    salesDefaults,
    historicalBySku,
    planningSeed,
    comparisonSnapshot,
    comparisonCurves,
    partnerCallOffShapes,
  };

  return { ok: true, scenario, warnings: errors };
}
