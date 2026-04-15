import type { NormalizedScenario } from "@/data/types";
import type { ServerTeamPublic } from "@/types/session";
import { FacilitatorTeamRevealPanel } from "./FacilitatorTeamRevealPanel";
import { TeamMonthVolumeCharts } from "./TeamMonthVolumeCharts";

type TabRound = 1 | 2;

type Props = {
  round: TabRound;
  teams: ServerTeamPublic[];
  scenario: NormalizedScenario | null;
};

export function FacilitatorDecisionsTab({ round, teams, scenario }: Props) {
  const claimed = teams.filter((t) => t.isClaimed);

  return (
    <div className="space-y-8">
      <FacilitatorTeamRevealPanel round={round} teams={teams} scenario={scenario} />
      {round === 1 ? (
        <section>
          <h2 className="text-sm font-black uppercase tracking-wide text-slate-500">Round 1 — Supply</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Team</th>
                  <th className="py-2 pr-4">Peak capacity</th>
                  <th className="py-2 pr-4">Production shift (wks)</th>
                  <th className="py-2">Call-off</th>
                </tr>
              </thead>
              <tbody>
                {claimed.map((t) => {
                  const d = t.round1Decisions;
                  return (
                    <tr key={t.teamId} className="border-b border-slate-100">
                      <td className="py-2 pr-4 font-medium text-slate-900">{t.teamName}</td>
                      <td className="py-2 pr-4 font-mono">{d ? d.peakCapacity : "—"}</td>
                      <td className="py-2 pr-4 font-mono">{d ? d.productionShift : "—"}</td>
                      <td className="py-2 capitalize">{d ? d.callOff : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section>
          <h2 className="text-sm font-black uppercase tracking-wide text-slate-500">Round 2 — Supply & launch</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[400px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Team</th>
                  <th className="py-2 pr-4">Peak capacity</th>
                  <th className="py-2">Build shift (wks)</th>
                </tr>
              </thead>
              <tbody>
                {claimed.map((t) => {
                  const d = t.round2Decisions;
                  return (
                    <tr key={t.teamId} className="border-b border-slate-100">
                      <td className="py-2 pr-4 font-medium text-slate-900">{t.teamName}</td>
                      <td className="py-2 pr-4 font-mono">{d ? d.peakCapacity : "—"}</td>
                      <td className="py-2 font-mono">{d ? d.buildShift : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {scenario ? (
            <div className="mt-6 overflow-x-auto">
              <h3 className="mb-2 text-xs font-bold uppercase text-slate-500">Launch week by SKU (0 = not in play)</h3>
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="py-2 pr-2">SKU</th>
                    {claimed.map((t) => (
                      <th key={t.teamId} className="py-2 pr-2 text-right font-semibold">
                        {t.teamName}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {scenario.skus.map((sku) => (
                    <tr key={sku.skuId} className="border-b border-slate-100">
                      <td className="py-1.5 pr-2 text-slate-800">{sku.name}</td>
                      {claimed.map((t) => {
                        const w = t.round2Decisions?.placements[sku.skuId] ?? 0;
                        return (
                          <td key={t.teamId} className="py-1.5 pr-2 text-right font-mono text-slate-700">
                            {w}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      )}

      <section>
        <h2 className="text-sm font-black uppercase tracking-wide text-slate-500">
          {round === 1 ? "Round 1" : "Round 2"} — Monthly volume by SKU
        </h2>
        <p className="mt-1 text-xs text-slate-500">Each chart shows units allocated to Month 1–3 from team sales plans.</p>
        <div className="mt-4">
          <TeamMonthVolumeCharts scenario={scenario} teams={teams} workshopRound={round} />
        </div>
      </section>
    </div>
  );
}
