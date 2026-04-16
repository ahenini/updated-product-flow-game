import { MerchPortfolioPanel, MerchTargetSummaryStrip } from "@/components/workshop/round1MerchRevealPanels";
import { MetricCard } from "@/components/layout/MetricCard";
import type { RoundOutcome } from "@/data/types";
import { pct, wholeNumber } from "@/simulation/mathUtils";
import type { MerchPortfolioBreakdown } from "@/simulation/merchPortfolioMetrics";
import type { ReactNode } from "react";

type Props = {
  outcome: RoundOutcome;
  merchPortfolio: MerchPortfolioBreakdown | null;
  selectedCount: number;
  footer?: ReactNode;
};

export function Round1RevealBody({ outcome, merchPortfolio, selectedCount, footer }: Props) {
  return (
    <>
      {merchPortfolio ? (
        <MerchTargetSummaryStrip
          selectedCount={selectedCount}
          breakdown={merchPortfolio}
          className="mb-4"
        />
      ) : null}
      {merchPortfolio ? <MerchPortfolioPanel breakdown={merchPortfolio} className="mb-4" /> : null}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <MetricCard label="System score" value={pct(outcome.systemScore)} note="Blended KPI view." />
        <MetricCard label="Merch score" value={pct(outcome.merchScore)} note="Average trend of selected SKUs." />
        <MetricCard label="OTIF" value={pct(outcome.otif)} note="Vs partner call-off (90% of plan volume)." />
        <MetricCard label="Peak inventory" value={wholeNumber(outcome.peakInventory)} note="Max on hand." />
        <MetricCard label="Booking $" value={`$${outcome.bookingDollars.toFixed(1)}M`} note="Sell-in." />
        <MetricCard label="Prebuild weeks" value={`${outcome.prebuildWeeks} wks`} note="Build horizon." />
      </div>
      <div className="mt-4 space-y-2 text-sm leading-7 text-slate-700">
        {outcome.narrative.map((line) => (
          <div key={line}>- {line}</div>
        ))}
      </div>
      {footer}
    </>
  );
}
