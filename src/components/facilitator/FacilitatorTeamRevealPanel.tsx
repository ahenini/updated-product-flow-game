import { useEffect, useMemo, useState } from "react";
import { MetricCard } from "@/components/layout/MetricCard";
import { SectionCard } from "@/components/layout/SectionCard";
import { Round1RevealBody } from "@/components/workshop/Round1RevealBody";
import { Round2OutcomeSnapshotCard } from "@/components/workshop/Round2OutcomeSnapshotCard";
import type { NormalizedScenario } from "@/data/types";
import { fmtPct, fmtUsdMillions, fmtWhole } from "@/lib/formatMetrics";
import {
  reconstructRound1Outcome,
  reconstructRound2Outcome,
} from "@/lib/reconstructTeamOutcome";
import type { ServerTeamPublic, WorkshopOutcomePayload } from "@/types/session";

type TabRound = 1 | 2;

type Props = {
  round: TabRound;
  teams: ServerTeamPublic[];
  scenario: NormalizedScenario | null;
};

function teamsEligibleForReveal(round: TabRound, teams: ServerTeamPublic[]) {
  return teams.filter((t) => {
    if (!t.isClaimed) return false;
    if (round === 1) return t.round1Decisions != null || t.round1Outcome != null;
    return t.round2Decisions != null || t.round2Outcome != null;
  });
}

function OutcomePayloadFallback({
  payload,
  variant,
}: {
  payload: WorkshopOutcomePayload;
  variant: "round1" | "round2";
}) {
  return (
    <>
      <p className="mb-3 text-xs text-amber-800">
        Decision payload not available — showing synced scores only (no merch view or full narrative).
      </p>
      <div className="text-sm font-semibold text-slate-800">{payload.label}</div>
      <p className="mb-3 text-xs text-slate-500">{payload.subtitle}</p>
      {variant === "round1" ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <MetricCard label="System score" value={fmtPct(payload.systemScore)} note="Blended KPI view." />
          <MetricCard label="Merch score" value={fmtPct(payload.merchScore)} note="Average trend of selected SKUs." />
          <MetricCard label="OTIF" value={fmtPct(payload.otif)} note="Vs partner call-off (90% of plan)." />
          <MetricCard label="Peak inventory" value={fmtWhole(payload.peakInventory)} note="Max on hand." />
          <MetricCard label="Booking $" value={fmtUsdMillions(payload.bookingDollars)} note="Sell-in." />
          <MetricCard label="Prebuild weeks" value={`${payload.prebuildWeeks} wks`} note="Build horizon." />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <MetricCard label="System score" value={fmtPct(payload.systemScore)} note="Overall performance." />
          <MetricCard label="OTIF" value={fmtPct(payload.otif)} note="Vs partner call-off (90% of plan)." />
          <MetricCard label="Peak inventory" value={fmtWhole(payload.peakInventory)} note="Max on hand." />
          <MetricCard label="Capacity utilization" value={fmtPct(payload.capacityUtilization)} note="Timeline utilization (synced field)." />
          <MetricCard label="Booking $" value={fmtUsdMillions(payload.bookingDollars)} note="Sell-in." />
          <MetricCard label="Starting build" value={`${payload.prebuildWeeks} wks`} note="Prebuild horizon." />
        </div>
      )}
    </>
  );
}

export function FacilitatorTeamRevealPanel({ round, teams, scenario }: Props) {
  const eligible = useMemo(() => teamsEligibleForReveal(round, teams), [round, teams]);
  const [teamId, setTeamId] = useState<number | null>(null);

  useEffect(() => {
    if (eligible.length === 0) {
      setTeamId(null);
      return;
    }
    setTeamId((prev) => {
      if (prev != null && eligible.some((t) => t.teamId === prev)) return prev;
      return eligible[0]?.teamId ?? null;
    });
  }, [eligible]);

  const team = teamId != null ? eligible.find((t) => t.teamId === teamId) : undefined;

  const round1View = useMemo(() => {
    if (round !== 1 || !scenario || !team) return null;
    const d = team.round1Decisions;
    if (d) {
      const r = reconstructRound1Outcome(scenario, d);
      if (r.ok) {
        return (
          <Round1RevealBody
            outcome={r.outcome}
            merchPortfolio={r.merchPortfolio}
            selectedCount={d.selectedSkuIds.length}
          />
        );
      }
      return <p className="text-sm text-rose-700">{r.error}</p>;
    }
    if (team.round1Outcome) {
      return <OutcomePayloadFallback payload={team.round1Outcome} variant="round1" />;
    }
    return <p className="text-sm text-slate-600">No Round 1 outcome for this team yet.</p>;
  }, [round, scenario, team]);

  const round2View = useMemo(() => {
    if (round !== 2 || !scenario || !team) return null;
    const d = team.round2Decisions;
    if (d) {
      const r = reconstructRound2Outcome(scenario, d);
      if (r.ok) return <Round2OutcomeSnapshotCard outcome={r.outcome} />;
      return <p className="text-sm text-rose-700">{r.error}</p>;
    }
    if (team.round2Outcome) {
      return <OutcomePayloadFallback payload={team.round2Outcome} variant="round2" />;
    }
    return <p className="text-sm text-slate-600">No Round 2 outcome for this team yet.</p>;
  }, [round, scenario, team]);

  if (!scenario) {
    return (
      <SectionCard title="Team reveal preview" subtitle="Same results the selected team sees after saving.">
        <p className="text-sm text-slate-600">Load a scenario in a team browser (or this one) to preview reveals.</p>
      </SectionCard>
    );
  }

  if (eligible.length === 0) {
    return (
      <SectionCard title="Team reveal preview" subtitle="Same results the selected team sees after saving.">
        <p className="text-sm text-slate-600">No claimed teams have submitted decisions for this round yet.</p>
      </SectionCard>
    );
  }

  return (
    <SectionCard
      title="Team reveal preview"
      subtitle={
        round === 1
          ? "Round 1 reveal (merch + system outcome) for the selected team."
          : "Round 2 outcome snapshot (same shape as the comparison page) for the selected team."
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="text-sm font-semibold text-slate-700" htmlFor="facilitator-reveal-team">
          Team
        </label>
        <select
          id="facilitator-reveal-team"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 shadow-sm"
          value={teamId ?? ""}
          onChange={(e) => setTeamId(Number(e.target.value))}
        >
          {eligible.map((t) => (
            <option key={t.teamId} value={t.teamId}>
              {t.teamName} (table {t.teamId})
            </option>
          ))}
        </select>
      </div>
      {round === 1 ? round1View : round2View}
    </SectionCard>
  );
}
