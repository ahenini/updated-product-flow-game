import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { NormalizedScenario } from "@/data/types";
import { monthVolumeUnits } from "@/lib/buildDecisionPayload";
import type { ServerTeamPublic } from "@/types/session";
import { teamChartColor } from "./teamChartColors";

type Props = {
  scenario: NormalizedScenario | null;
  teams: ServerTeamPublic[];
  workshopRound: 1 | 2;
};

function claimedWithDecisions(teams: ServerTeamPublic[], workshopRound: 1 | 2): ServerTeamPublic[] {
  return teams.filter((t) => {
    if (!t.isClaimed) return false;
    if (workshopRound === 1) return t.round1Decisions != null && Object.keys(t.round1Decisions.salesEdits).length > 0;
    return t.round2Decisions != null && Object.keys(t.round2Decisions.salesEdits).length > 0;
  });
}

function unionSkuIds(teams: ServerTeamPublic[], workshopRound: 1 | 2, scenario: NormalizedScenario | null): string[] {
  const set = new Set<string>();
  for (const t of teams) {
    const dec = workshopRound === 1 ? t.round1Decisions : t.round2Decisions;
    if (!dec) continue;
    for (const id of Object.keys(dec.salesEdits)) set.add(id);
  }
  const ids = [...set];
  if (!scenario) return ids.sort();
  const order = new Map(scenario.skus.map((s, i) => [s.skuId, i]));
  return ids.sort((a, b) => (order.get(a) ?? 9999) - (order.get(b) ?? 9999));
}

function labelForSku(scenario: NormalizedScenario | null, skuId: string): string {
  if (!scenario) return skuId;
  const sku = scenario.skuById.get(skuId);
  return sku ? sku.name : skuId;
}

export function TeamMonthVolumeCharts({ scenario, teams, workshopRound }: Props) {
  const withData = claimedWithDecisions(teams, workshopRound);
  if (withData.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        No decision snapshots with sales data for this round yet. Teams must finalize and submit while connected to the
        workshop server.
      </p>
    );
  }

  const skuIds = unionSkuIds(withData, workshopRound, scenario);
  const chartHeight = Math.min(720, Math.max(200, skuIds.length * 26));

  const buildRows = (monthIdx: 0 | 1 | 2) =>
    skuIds.map((skuId) => {
      const row: Record<string, string | number> = {
        name: labelForSku(scenario, skuId),
      };
      for (const t of withData) {
        const dec = workshopRound === 1 ? t.round1Decisions : t.round2Decisions;
        const edit = dec?.salesEdits[skuId];
        row[`t${t.teamId}`] = edit ? Math.round(monthVolumeUnits(edit, monthIdx)) : 0;
      }
      return row;
    });

  const m1 = buildRows(0);
  const m2 = buildRows(1);
  const m3 = buildRows(2);

  const bars = withData.map((t) => (
    <Bar
      key={t.teamId}
      dataKey={`t${t.teamId}`}
      name={t.teamName}
      fill={teamChartColor(t.teamId)}
      radius={[0, 2, 2, 0]}
    />
  ));

  const monthBlock = (title: string, data: typeof m1) => (
    <div className="min-w-0 flex-1">
      <h3 className="mb-2 text-center text-xs font-bold uppercase tracking-wide text-slate-500">{title}</h3>
      <div style={{ height: chartHeight }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 8, left: 4, bottom: 4 }} barCategoryGap="12%">
            <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200" />
            <XAxis type="number" tick={{ fontSize: 11 }} />
            <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 10 }} interval={0} />
            <Tooltip />
            {bars}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        {withData.map((t) => (
          <span key={t.teamId} className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: teamChartColor(t.teamId) }} />
            {t.teamName}
          </span>
        ))}
      </div>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-4">
        {monthBlock("Month 1 volume (units)", m1)}
        {monthBlock("Month 2 volume (units)", m2)}
        {monthBlock("Month 3 volume (units)", m3)}
      </div>
    </div>
  );
}
