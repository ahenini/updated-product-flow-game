import type { NormalizedScenario, RoundOutcome } from "./types";

export function outcomeFromCsvBundle(
  scenario: NormalizedScenario,
  roundId: "round1" | "round2",
): RoundOutcome | null {
  const snap = scenario.comparisonSnapshot.get(roundId);
  const curves = scenario.comparisonCurves.get(roundId);
  if (!snap || !curves?.length) return null;
  const bookingCurve = curves.map((c) => c.bookingUnits);
  const plannedCurve = curves.map((c) => c.plannedUnits);
  const trueDemandCurve = curves.map((c) => c.trueDemandUnits);
  const inventoryCurve = curves.map((c) => c.inventoryUnits);
  const ss = Math.round(snap.systemScore);
  return {
    label: roundId === "round1" ? "Round 1" : "Round 2",
    subtitle: "Bundled snapshot (CSV)",
    merchScore: Math.min(100, ss + 5),
    salesScore: Math.min(100, ss + 2),
    planningScore: Math.min(100, ss - 3),
    supplyScore: Math.min(100, ss - 1),
    systemScore: snap.systemScore,
    otif: snap.otif,
    peakInventory: snap.peakInventory,
    capacityUtilization: snap.capacityUtilization,
    peakCapacityUnits: snap.peakCapacityUnits ?? scenario.config.peakCapacity,
    bookingDollars: snap.bookingDollars,
    stockoutWeeks: snap.stockoutWeeks,
    prebuildWeeks: snap.prebuildWeeks,
    bookingCurve,
    plannedCurve,
    trueDemandCurve,
    inventoryCurve,
    narrative: [
      "Values loaded from comparison_snapshot.csv and comparison_curves.csv.",
      "Run both rounds in-session to replace this with live simulation outcomes.",
    ],
  };
}

export function resolveComparisonPair(
  scenario: NormalizedScenario | null,
  outcomes: { round1?: RoundOutcome; round2?: RoundOutcome },
): { round1: RoundOutcome; round2: RoundOutcome } | null {
  if (outcomes.round1 && outcomes.round2) return { round1: outcomes.round1, round2: outcomes.round2 };
  if (!scenario) return null;
  const a = outcomeFromCsvBundle(scenario, "round1");
  const b = outcomeFromCsvBundle(scenario, "round2");
  if (a && b) return { round1: a, round2: b };
  return null;
}
