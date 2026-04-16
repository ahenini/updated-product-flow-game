import { MetricCard } from "@/components/layout/MetricCard";
import type { RoundOutcome } from "@/data/types";
import { fmtPct, fmtUsdMillions, fmtWhole } from "@/lib/formatMetrics";

type Props = {
  outcome: RoundOutcome;
};

/** Matches the “Round 2 snapshot” card on the comparison page (single-round metrics + narrative). */
export function Round2OutcomeSnapshotCard({ outcome }: Props) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard label="System score" value={fmtPct(outcome.systemScore)} note="Overall performance." />
        <MetricCard label="OTIF" value={fmtPct(outcome.otif)} note="Vs partner call-off (90% of plan)." />
        <MetricCard label="Peak inventory" value={fmtWhole(outcome.peakInventory)} note="Max on hand." />
        <MetricCard label="Peak capacity" value={fmtWhole(outcome.peakCapacityUnits)} note="Units per week (slider)." />
        <MetricCard label="Booking $" value={fmtUsdMillions(outcome.bookingDollars)} note="Sell-in." />
        <MetricCard label="Starting build" value={`${outcome.prebuildWeeks} wks`} note="Prebuild horizon." />
      </div>
      <div className="mt-4 space-y-2 text-sm leading-7 text-slate-700">
        {outcome.narrative.map((line) => (
          <div key={line}>- {line}</div>
        ))}
      </div>
    </>
  );
}
