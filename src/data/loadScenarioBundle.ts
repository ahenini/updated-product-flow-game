import { loadCsvFile } from "./csvLoader";
import { normalizeScenario } from "./scenarioNormalizer";
import type { NormalizeResult } from "./scenarioNormalizer";

export async function loadScenarioBundle(baseUrl = "/data"): Promise<NormalizeResult> {
  const loadErrors: string[] = [];

  const [
    scenarioCfg,
    skus,
    marketPulse,
    trendPills,
    partnerComments,
    partnerCalloffShapes,
    salesDefaults,
    historical,
    planningSeed,
    comparisonSnap,
    comparisonCurves,
  ] = await Promise.all([
    loadCsvFile<Record<string, unknown>>(baseUrl, "scenario_config.csv", "scenario_config"),
    loadCsvFile<Record<string, unknown>>(baseUrl, "skus.csv", "skus"),
    loadCsvFile<Record<string, unknown>>(baseUrl, "market_pulse.csv", "market_pulse"),
    loadCsvFile<Record<string, unknown>>(baseUrl, "trend_pills.csv", "trend_pills"),
    loadCsvFile<Record<string, unknown>>(baseUrl, "partner_comments.csv", "partner_comments"),
    loadCsvFile<Record<string, unknown>>(baseUrl, "partner_calloff_shapes.csv", "partner_calloff_shapes"),
    loadCsvFile<Record<string, unknown>>(baseUrl, "sales_defaults.csv", "sales_defaults"),
    loadCsvFile<Record<string, unknown>>(baseUrl, "historical_demand.csv", "historical_demand"),
    loadCsvFile<Record<string, unknown>>(baseUrl, "planning_seed.csv", "planning_seed"),
    loadCsvFile<Record<string, unknown>>(baseUrl, "comparison_snapshot.csv", "comparison_snapshot"),
    loadCsvFile<Record<string, unknown>>(baseUrl, "comparison_curves.csv", "comparison_curves"),
  ]);

  const req = [scenarioCfg, skus, marketPulse, trendPills, partnerComments, salesDefaults, historical];
  const names = [
    "scenario_config.csv",
    "skus.csv",
    "market_pulse.csv",
    "trend_pills.csv",
    "partner_comments.csv",
    "sales_defaults.csv",
    "historical_demand.csv",
  ];
  req.forEach((r, i) => {
    if (!r.ok) loadErrors.push(`${names[i]}: ${r.error}`);
  });
  if (!partnerCalloffShapes.ok) {
    loadErrors.push(`partner_calloff_shapes.csv: ${partnerCalloffShapes.error}`);
  }

  if (!scenarioCfg.ok || !scenarioCfg.rows.length) {
    return { ok: false, errors: loadErrors.length ? loadErrors : ["Could not load scenario_config.csv"] };
  }

  const seasonWeeks = Number((scenarioCfg.rows[0] as { season_weeks?: string }).season_weeks) || 13;

  const norm = normalizeScenario(
    {
      scenario_config: scenarioCfg.ok ? scenarioCfg.rows : [],
      skus: skus.ok ? skus.rows : [],
      market_pulse: marketPulse.ok ? marketPulse.rows : [],
      trend_pills: trendPills.ok ? trendPills.rows : [],
      partner_comments: partnerComments.ok ? partnerComments.rows : [],
      partner_calloff_shapes: partnerCalloffShapes.ok ? partnerCalloffShapes.rows : undefined,
      sales_defaults: salesDefaults.ok ? salesDefaults.rows : [],
      historical_demand: historical.ok ? historical.rows : [],
      planning_seed: planningSeed.ok ? planningSeed.rows : undefined,
      comparison_snapshot: comparisonSnap.ok ? comparisonSnap.rows : undefined,
      comparison_curves: comparisonCurves.ok ? comparisonCurves.rows : undefined,
    },
    seasonWeeks,
  );

  if (!norm.ok) return norm;

  return {
    ok: true,
    scenario: norm.scenario,
    warnings: [...loadErrors, ...norm.warnings],
  };
}
