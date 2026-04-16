import { z } from "zod";

const boolish = z
  .union([z.boolean(), z.string()])
  .transform((v) => v === true || v === "true" || v === "1");

export const scenarioConfigRowSchema = z.object({
  scenario_id: z.string(),
  season_weeks: z.coerce.number().int().positive(),
  month1_weeks: z.coerce.number().int().positive(),
  month2_weeks: z.coerce.number().int().positive(),
  month3_weeks: z.coerce.number().int().positive(),
  peak_capacity: z.coerce.number().positive(),
  starting_build_week: z.coerce.number().int().min(0),
  currency: z.string(),
});

export const skuRowSchema = z.object({
  sku_id: z.string(),
  name: z.string(),
  segment: z.string(),
  trend: z.coerce.number(),
  demand: z.coerce.number(),
  wholesale_price: z.coerce.number(),
  hero_color: z.string(),
  emoji: z.string(),
  image_url: z.string().optional().default(""),
  default_launch_week: z.coerce.number().int().min(0),
  preselected_round1: boolish,
  preselected_round2: boolish,
  is_carryover: boolish.optional().default(false),
  hidden_partner_preference: z.coerce.number().min(0).max(1),
});

export const marketPulseRowSchema = z.object({
  order: z.coerce.number(),
  message: z.string(),
});

export const trendPillRowSchema = z.object({
  label: z.string(),
  tone: z.enum(["emerald", "blue", "amber", "rose"]),
});

export const partnerCommentRowSchema = z.object({
  order: z.coerce.number(),
  comment: z.string(),
});

export const salesDefaultRowSchema = z.object({
  sku_id: z.string(),
  volume: z.coerce.number().min(0),
  month1_pct: z.coerce.number().min(0).max(100),
  month2_pct: z.coerce.number().min(0).max(100),
  month3_pct: z.coerce.number().min(0).max(100),
});

export const historicalDemandRowSchema = z.object({
  sku_id: z.string(),
  week: z.coerce.number().int().min(1).max(52),
  units: z.coerce.number().min(0),
});

export const planningSeedRowSchema = z.object({
  week: z.coerce.number().int().min(1).max(52),
  planned_units: z.coerce.number().min(0),
});

export const comparisonSnapshotRowSchema = z.object({
  round_id: z.enum(["round1", "round2"]),
  system_score: z.coerce.number(),
  otif: z.coerce.number(),
  peak_inventory: z.coerce.number(),
  capacity_utilization: z.coerce.number(),
  peak_capacity: z.coerce.number().positive().optional(),
  booking_dollars: z.coerce.number(),
  stockout_weeks: z.coerce.number().int().min(0),
  prebuild_weeks: z.coerce.number().int().min(0),
});

export const comparisonCurveRowSchema = z.object({
  round_id: z.enum(["round1", "round2"]),
  week: z.coerce.number().int().min(1).max(52),
  booking_units: z.coerce.number(),
  planned_units: z.coerce.number(),
  true_demand_units: z.coerce.number(),
  inventory_units: z.coerce.number(),
});

/** One row per call-off mode; w1…w13 are relative weekly shape weights (season weeks). */
export const partnerCalloffShapeRowSchema = z.object({
  mode: z.enum(["front", "balanced", "back"]),
  w1: z.coerce.number().positive(),
  w2: z.coerce.number().positive(),
  w3: z.coerce.number().positive(),
  w4: z.coerce.number().positive(),
  w5: z.coerce.number().positive(),
  w6: z.coerce.number().positive(),
  w7: z.coerce.number().positive(),
  w8: z.coerce.number().positive(),
  w9: z.coerce.number().positive(),
  w10: z.coerce.number().positive(),
  w11: z.coerce.number().positive(),
  w12: z.coerce.number().positive(),
  w13: z.coerce.number().positive(),
});
