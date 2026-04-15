import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { heroColorHex } from "@/components/merch/heroColorHex";
import { MetricCard, type MetricTargetStatus } from "@/components/layout/MetricCard";
import { compactShares, type MerchPortfolioBreakdown } from "@/simulation/merchPortfolioMetrics";
import { ROUND1_MERCH_TARGETS } from "@/simulation/round1MerchTargets";
import { pct, wholeNumber } from "@/simulation/mathUtils";

const SEGMENT_PIE_COLORS = [
  "#2563eb",
  "#7c3aed",
  "#059669",
  "#d97706",
  "#db2777",
  "#0891b2",
  "#65a30d",
  "#ea580c",
  "#64748b",
];

function segmentPieFill(name: string, index: number): string {
  if (name === "Other") return "#64748b";
  return SEGMENT_PIE_COLORS[index % SEGMENT_PIE_COLORS.length];
}

function colorPieFill(name: string): string {
  if (name === "Other") return "#64748b";
  return heroColorHex(name);
}

const PIE_SLICE_STROKE = "#94a3b8";
const PIE_SLICE_STROKE_WIDTH = 2;

function MerchSharePie({
  title,
  data,
  fillForIndex,
}: {
  title: string;
  data: { name: string; value: number }[];
  fillForIndex: (name: string, index: number) => string;
}) {
  const isEmpty = !data.length || data.every((d) => d.value <= 0);
  return (
    <div className="min-h-[240px] rounded-xl bg-slate-50/80 p-2 ring-1 ring-slate-100">
      <div className="px-2 pt-1 text-center text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">{title}</div>
      {isEmpty ? (
        <div className="flex h-[200px] items-center justify-center text-sm text-slate-400">—</div>
      ) : (
        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={28}
                outerRadius={72}
                paddingAngle={1}
              >
                {data.map((entry, index) => (
                  <Cell
                    key={entry.name}
                    fill={fillForIndex(entry.name, index)}
                    stroke={PIE_SLICE_STROKE}
                    strokeWidth={PIE_SLICE_STROKE_WIDTH}
                  />
                ))}
              </Pie>
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0];
                  const name = String(row.name ?? "");
                  const value = Number(row.value ?? 0);
                  return (
                    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 shadow-md">
                      <div className="font-semibold">{name}</div>
                      <div>{value} SKU(s)</div>
                    </div>
                  );
                }}
              />
              <Legend
                layout="vertical"
                align="right"
                verticalAlign="middle"
                wrapperStyle={{ fontSize: 11 }}
                formatter={(value) => <span className="text-slate-700">{value}</span>}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

function compareAssortmentToTarget(count: number, target: number): MetricTargetStatus {
  if (count === target) return "on";
  return count > target ? "over" : "under";
}

function comparePctToTarget(actual: number, target: number): MetricTargetStatus {
  if (Math.abs(actual - target) <= 0.5) return "on";
  return actual > target ? "over" : "under";
}

export function MerchTargetSummaryStrip({
  selectedCount,
  breakdown,
  className = "",
}: {
  selectedCount: number;
  breakdown: MerchPortfolioBreakdown;
  className?: string;
}) {
  const empty = breakdown.count === 0;
  const assortmentStatus = compareAssortmentToTarget(selectedCount, ROUND1_MERCH_TARGETS.assortmentSize);
  const newStatus =
    empty || breakdown.pctNew == null ? undefined : comparePctToTarget(breakdown.pctNew, ROUND1_MERCH_TARGETS.pctNew);
  const carryStatus =
    empty || breakdown.pctCarryover == null
      ? undefined
      : comparePctToTarget(breakdown.pctCarryover, ROUND1_MERCH_TARGETS.pctCarryover);
  return (
    <div className={`grid gap-3 sm:grid-cols-2 lg:grid-cols-3 ${className}`}>
      <MetricCard
        label="Assortment size"
        value={`${selectedCount} / ${ROUND1_MERCH_TARGETS.assortmentSize}`}
        note={`Target ${ROUND1_MERCH_TARGETS.assortmentSize} SKUs in the seasonal buy.`}
        targetStatus={assortmentStatus}
      />
      <MetricCard
        label="New"
        value={empty ? "—" : pct(breakdown.pctNew!)}
        note={`Target ${ROUND1_MERCH_TARGETS.pctNew}% new (share of selected SKUs).`}
        targetStatus={newStatus}
      />
      <MetricCard
        label="Carryover"
        value={empty ? "—" : pct(breakdown.pctCarryover!)}
        note={`Target ${ROUND1_MERCH_TARGETS.pctCarryover}% carryover (share of selected SKUs).`}
        targetStatus={carryStatus}
      />
    </div>
  );
}

export function MerchPortfolioPanel({
  breakdown,
  className = "",
}: {
  breakdown: MerchPortfolioBreakdown;
  className?: string;
}) {
  const seg = compactShares(breakdown.bySegment, 8);
  const col = compactShares(breakdown.byColor, 8);
  const empty = breakdown.count === 0;
  const segPie = seg.map((r) => ({ name: r.key, value: r.count }));
  const colPie = col.map((r) => ({ name: r.key, value: r.count }));
  return (
    <div className={`rounded-2xl border border-slate-200 bg-white p-4 ring-1 ring-slate-100 ${className}`}>
      <div className="text-sm font-black text-slate-900">Portfolio mix</div>
      <p className="mt-1 text-xs text-slate-500">
        Share of the current selection. Demand coverage is your total demand score vs the sum of the top {empty ? "N" : breakdown.count}{" "}
        SKUs in the catalog by demand (N = how many SKUs you selected).
      </p>
      <div className="mt-3">
        <MetricCard
          label="Demand coverage"
          value={empty ? "—" : pct(breakdown.demandCoveragePct)}
          note={
            empty
              ? "Select SKUs to measure coverage vs the top-N demand benchmark."
              : `Vs sum of top ${breakdown.count} catalog SKUs by demand (${wholeNumber(breakdown.benchmarkTopKDemandSum)} pts).`
          }
        />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <MerchSharePie title="By segment" data={segPie} fillForIndex={segmentPieFill} />
        <MerchSharePie title="By hero color" data={colPie} fillForIndex={(name) => colorPieFill(name)} />
      </div>
    </div>
  );
}
