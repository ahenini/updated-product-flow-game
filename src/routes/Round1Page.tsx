import { useEffect, useMemo } from "react";
import {
  Area,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { heroColorHex } from "@/components/merch/heroColorHex";
import { HeroColorPill } from "@/components/merch/HeroColorPill";
import { SkuEmoji } from "@/components/merch/SkuEmoji";
import { SkuTrendDemandPies } from "@/components/merch/SkuTrendDemandPies";
import { MetricCard, type MetricTargetStatus } from "@/components/layout/MetricCard";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionCard } from "@/components/layout/SectionCard";
import { PlanningInteractiveChart } from "@/components/planning/PlanningInteractiveChart";
import { SalesMonthMixChart } from "@/components/sales/SalesMonthMixChart";
import { MONTH_BUCKETS, ROUND1_LAUNCH_WEEK, WEEKS } from "@/simulation/constants";
import {
  aggregateHistoricalDemand,
  aggregateWeeklyBooking,
  buildSupplyModel,
  buildTrueDemandSeries,
  computeSalesRows,
  isMonthBucketAvailableForLaunch,
  runSimulation,
} from "@/simulation/engine";
import {
  compactShares,
  computeMerchPortfolioBreakdown,
  type MerchPortfolioBreakdown,
} from "@/simulation/merchPortfolioMetrics";
import { ROUND1_MERCH_TARGETS } from "@/simulation/round1MerchTargets";
import { pct, usd, wholeNumber } from "@/simulation/mathUtils";
import { useWorkshopStore } from "@/store/workshopStore";

function placementsRound1(selectedIds: string[], skuById: Map<string, import("@/data/types").Sku>) {
  const p: Record<string, number> = {};
  for (const id of selectedIds) {
    const sku = skuById.get(id);
    if (sku) p[id] = ROUND1_LAUNCH_WEEK;
  }
  return p;
}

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

/** Same neutral stroke on every slice so light fills (e.g. White) don’t look like the only outlined piece. */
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

/** Whole percentage points vs target; within 0.5pt counts as on target. */
function comparePctToTarget(actual: number, target: number): MetricTargetStatus {
  if (Math.abs(actual - target) <= 0.5) return "on";
  return actual > target ? "over" : "under";
}

function MerchTargetSummaryStrip({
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

function MerchPortfolioPanel({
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

export function Round1Page() {
  const scenario = useWorkshopStore((s) => s.scenario);
  const step = useWorkshopStore((s) => s.round1Step);
  const selectedIds = useWorkshopStore((s) => s.round1SelectedIds);
  const salesEdits = useWorkshopStore((s) => s.round1SalesEdits);
  const planSeries = useWorkshopStore((s) => s.round1PlanSeries);
  const peakCapacity = useWorkshopStore((s) => s.round1PeakCapacity);
  const productionShift = useWorkshopStore((s) => s.round1ProductionShift);
  const callOff = useWorkshopStore((s) => s.round1CallOff);
  const outcome = useWorkshopStore((s) => s.outcomes.round1);

  const setStep = useWorkshopStore((s) => s.setRound1Step);
  const toggleSku = useWorkshopStore((s) => s.toggleRound1Sku);
  const setSalesField = useWorkshopStore((s) => s.setRound1SalesField);
  const setRound1SalesMix = useWorkshopStore((s) => s.setRound1SalesMix);
  const setPeak = useWorkshopStore((s) => s.setRound1PeakCapacity);
  const setShift = useWorkshopStore((s) => s.setRound1ProductionShift);
  const setCallOff = useWorkshopStore((s) => s.setRound1CallOff);
  const syncRound1PlanToBookings = useWorkshopStore((s) => s.syncRound1PlanToBookings);
  const finalizeRound1 = useWorkshopStore((s) => s.finalizeRound1);

  useEffect(() => {
    if (step === 3) syncRound1PlanToBookings();
  }, [step, syncRound1PlanToBookings]);

  const selectedSkus = useMemo(() => {
    if (!scenario) return [];
    return selectedIds.map((id) => scenario.skuById.get(id)).filter(Boolean) as import("@/data/types").Sku[];
  }, [scenario, selectedIds]);

  const merchPortfolio = useMemo(
    () => (scenario ? computeMerchPortfolioBreakdown(selectedSkus, scenario.skus) : null),
    [scenario, selectedSkus],
  );

  const placements = useMemo(
    () => (scenario ? placementsRound1(selectedIds, scenario.skuById) : {}),
    [scenario, selectedIds],
  );

  const salesRows = useMemo(() => {
    if (!scenario) return [];
    return computeSalesRows(selectedSkus, placements, salesEdits, scenario.salesDefaults);
  }, [scenario, selectedSkus, placements, salesEdits]);

  const salesTotals = useMemo(() => {
    const monthlyUnits = MONTH_BUCKETS.map((_, index) =>
      salesRows.reduce((total, row) => total + row.monthUnits[index], 0),
    );
    const monthlyDollars = MONTH_BUCKETS.map((_, index) =>
      salesRows.reduce((total, row) => total + row.monthlyDollars[index], 0),
    );
    const totalUnits = monthlyUnits.reduce((a, b) => a + b, 0);
    const totalDollars = monthlyDollars.reduce((a, b) => a + b, 0);
    return {
      monthlyUnits,
      totalUnits,
      totalDollars,
      monthOneShare: totalUnits > 0 ? (monthlyUnits[0] / totalUnits) * 100 : 0,
    };
  }, [salesRows]);

  const bookingWeekly = useMemo(() => aggregateWeeklyBooking(salesRows), [salesRows]);
  const historicalWeekly = useMemo(
    () => aggregateHistoricalDemand(selectedSkus, placements, scenario?.historicalBySku ?? new Map()),
    [selectedSkus, placements, scenario],
  );

  const planningChartData = useMemo(
    () =>
      WEEKS.map((week, index) => ({
        week: `W${week}`,
        raw: bookingWeekly[index] ?? 0,
        historical: historicalWeekly[index] ?? 0,
        plan: planSeries[index] ?? 0,
      })),
    [bookingWeekly, historicalWeekly, planSeries],
  );

  const preview = useMemo(() => {
    if (!scenario || selectedSkus.length === 0) return null;
    const buildWeeks = scenario.config.startingBuildWeek + productionShift;
    return runSimulation({
      selectedSkus,
      placements,
      salesEdits,
      salesDefaults: scenario.salesDefaults,
      historicalBySku: scenario.historicalBySku,
      planSeries,
      peakCapacity,
      buildShiftWeeks: buildWeeks,
      callOffMode: callOff,
      otifDemandBasis: "planned",
      planMirrorsBookings: true,
      label: "Preview",
      subtitle: "",
    });
  }, [scenario, selectedSkus, placements, salesEdits, planSeries, peakCapacity, productionShift, callOff]);

  const supplyPreview = useMemo(() => {
    if (!scenario) return null;
    const td = buildTrueDemandSeries(bookingWeekly, historicalWeekly);
    return buildSupplyModel(
      planSeries,
      td,
      peakCapacity,
      scenario.config.startingBuildWeek + productionShift,
      "planned",
    );
  }, [scenario, bookingWeekly, historicalWeekly, planSeries, peakCapacity, productionShift]);

  if (!scenario) {
    return <div className="text-center text-slate-600">Loading scenario…</div>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Round 1"
        title="Sequential planning flow"
        description="Merch, sales, planning, supply, and reveal—one role at a time. Outcomes feed the comparison page when you finalize."
      />

      <div className="grid gap-2 md:grid-cols-5">
        {(["Merch", "Sales", "Planning", "Supply", "Reveal"] as const).map((label, i) => {
          const n = i + 1;
          const active = step === n;
          const done = step > n;
          return (
            <div
              key={label}
              className={`rounded-2xl border p-3 ${
                active ? "border-orange-300 bg-orange-50" : done ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-white"
              }`}
            >
              <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Step {n}</div>
              <div className="mt-1 text-sm font-black text-slate-900">{label}</div>
            </div>
          );
        })}
      </div>

      {step === 1 && (
        <SectionCard
          title="Merchandising"
          subtitle="Build your assortment. Targets below are a guide—you can move on anytime."
        >
          {merchPortfolio ? (
            <MerchTargetSummaryStrip
              selectedCount={selectedIds.length}
              breakdown={merchPortfolio}
              className="mb-4"
            />
          ) : null}
          {merchPortfolio ? <MerchPortfolioPanel breakdown={merchPortfolio} className="mb-4" /> : null}
          <div className="mb-4 rounded-2xl bg-slate-50 p-4 text-sm leading-7 text-slate-700 ring-1 ring-slate-200">
            <div className="font-bold text-slate-900">Market pulse</div>
            {scenario.marketPulse.map((m) => (
              <div key={m.order}>{m.message}</div>
            ))}
          </div>
          <div className="mb-4 flex flex-wrap gap-2">
            {scenario.trendPills.map((p) => (
              <div
                key={p.label}
                className={`rounded-2xl px-3 py-2 text-xs font-semibold ring-1 ${
                  p.tone === "emerald"
                    ? "bg-emerald-50 text-emerald-700 ring-emerald-100"
                    : p.tone === "blue"
                      ? "bg-blue-50 text-blue-700 ring-blue-100"
                      : p.tone === "amber"
                        ? "bg-amber-50 text-amber-700 ring-amber-100"
                        : "bg-rose-50 text-rose-700 ring-rose-100"
                }`}
              >
                {p.label}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {scenario.skus.map((sku) => {
              const isSelected = selectedIds.includes(sku.skuId);
              return (
                <button
                  key={sku.skuId}
                  type="button"
                  onClick={() => toggleSku(sku.skuId)}
                  className={`rounded-3xl border p-3 text-left transition hover:-translate-y-0.5 ${
                    isSelected ? "border-emerald-300 bg-emerald-50 shadow-sm" : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <SkuEmoji sku={sku} size="md" className="shrink-0" />
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <SkuTrendDemandPies trend={sku.trend} demand={sku.demand} />
                      <HeroColorPill name={sku.heroColor} />
                    </div>
                  </div>
                  <div className="mt-3 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold leading-snug text-slate-900">{sku.name}</div>
                      <span
                        className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wide ${
                          sku.isCarryover ? "bg-amber-100 text-amber-900" : "bg-sky-100 text-sky-900"
                        }`}
                      >
                        {sku.isCarryover ? "Carryover" : "New"}
                      </span>
                    </div>
                    <div
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] ${
                        isSelected ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {isSelected ? "Chosen" : "Available"}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setStep(2)}
            className="mt-4 rounded-2xl bg-orange-600 px-5 py-3 text-sm font-bold text-white"
          >
            Next: Sales
          </button>
        </SectionCard>
      )}

      {step === 2 && (
        <SectionCard title="Sales" subtitle="Monthly sell-in by SKU">
          <div className="mb-4 grid gap-3 md:grid-cols-3">
            <MetricCard label="Booked units" value={wholeNumber(salesTotals.totalUnits)} note="Sum of volume inputs." />
            <MetricCard label="Booking $" value={usd(salesTotals.totalDollars)} note="Wholesale dollars." />
            <MetricCard label="M1 share" value={pct(salesTotals.monthOneShare)} note="Front-load indicator." />
          </div>
          <div className="space-y-4">
            {salesRows.map((row) => (
              <div key={row.sku.skuId} className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="grid gap-4 xl:grid-cols-[280px_1fr]">
                  <div className="space-y-3">
                    <SkuEmoji sku={row.sku} size="md" />
                    <div>
                      <div className="text-lg font-black text-slate-900">{row.sku.name}</div>
                      <div className="text-sm text-slate-500">
                        {row.sku.segment} · {row.sku.heroColor} · Launch W{row.launchWeek}
                      </div>
                    </div>
                    <label className="block rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
                      <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
                        Total volume
                      </div>
                      <input
                        type="number"
                        min={0}
                        className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-base font-semibold"
                        value={row.edit.volume}
                        onChange={(e) => setSalesField(row.sku.skuId, "volume", Number(e.target.value))}
                      />
                    </label>
                  </div>
                  <div className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-3">
                      {MONTH_BUCKETS.map((month, index) => {
                        const share = row.shares[index] * 100;
                        const available = isMonthBucketAvailableForLaunch(index, row.launchWeek);
                        const weekRange =
                          month.weeks.length === 4
                            ? `W${month.weeks[0]}–${month.weeks[3]}`
                            : `W${month.weeks[0]}–${month.weeks[month.weeks.length - 1]}`;
                        return (
                          <div
                            key={month.id}
                            className={`rounded-2xl border border-slate-200 bg-slate-50 p-4 ring-1 ring-slate-200 ${
                              !available ? "bg-slate-100 opacity-75" : ""
                            }`}
                          >
                            <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                              <span>
                                {month.label}{" "}
                                <span className="font-normal text-slate-400">({weekRange})</span>
                              </span>
                              <span>{available ? pct(share) : "—"}</span>
                            </div>
                            {!available ? (
                              <p className="mt-2 text-xs leading-5 text-slate-500">
                                Not available — launch is week {row.launchWeek} (after this month).
                              </p>
                            ) : null}
                            <div className="mt-2 text-sm font-black text-slate-900">
                              {available ? `${wholeNumber(row.monthUnits[index])} units` : "0 units"}
                            </div>
                            <div className="text-xs text-slate-500">
                              {available ? usd(row.monthlyDollars[index]) : usd(0)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <SalesMonthMixChart
                      sku={row.sku}
                      launchWeek={row.launchWeek}
                      edit={row.edit}
                      onMixCommit={(next) =>
                        setRound1SalesMix(row.sku.skuId, next.month1, next.month2, next.month3)
                      }
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="rounded-2xl bg-slate-100 px-4 py-2 text-sm font-bold" onClick={() => setStep(1)}>
              Back
            </button>
            <button
              type="button"
              className="rounded-2xl bg-orange-600 px-5 py-3 text-sm font-bold text-white"
              onClick={() => {
                syncRound1PlanToBookings();
                setStep(3);
              }}
            >
              Next: Planning
            </button>
          </div>
        </SectionCard>
      )}

      {step === 3 && (
        <SectionCard
          title="Planning"
          subtitle="The weekly demand plan is fixed to match bookings from the sales step (read-only)."
        >
          <p className="mb-4 text-sm leading-7 text-slate-600">
            There is no manual curve shaping in Round 1. The orange series tracks the same totals as weekly
            bookings so supply can be evaluated against partner commitments.
          </p>
          <PlanningInteractiveChart data={planningChartData} onChange={() => {}} readOnly />
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="rounded-2xl bg-slate-100 px-4 py-2 text-sm font-bold" onClick={() => setStep(2)}>
              Back
            </button>
            <button
              type="button"
              className="rounded-2xl bg-orange-600 px-5 py-3 text-sm font-bold text-white"
              onClick={() => setStep(4)}
            >
              Next: Supply
            </button>
          </div>
        </SectionCard>
      )}

      {step === 4 && preview && supplyPreview && (
        <SectionCard title="Supply chain" subtitle="Capacity and partner call-off profile.">
          <div className="mb-4 grid gap-3 md:grid-cols-4">
            <MetricCard label="OTIF (preview)" value={pct(preview.otif)} note="Measured vs weekly bookings." />
            <MetricCard label="Peak inventory" value={wholeNumber(preview.peakInventory)} note="Season peak." />
            <MetricCard label="Peak capacity" value={wholeNumber(preview.peakCapacityUnits)} note="Units per week." />
            <MetricCard label="Stockout weeks" value={String(preview.stockoutWeeks)} note="Weeks with unmet demand." />
          </div>
          <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
            <div className="h-[380px] rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={supplyPreview.chartData}>
                  <CartesianGrid strokeDasharray="2 8" stroke="#f1f5f9" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(value) => [wholeNumber(Number(value)), ""]} />
                  <Legend />
                  <ReferenceLine
                    y={peakCapacity}
                    stroke="#94a3b8"
                    strokeWidth={1}
                    strokeDasharray="4 10"
                    label="Peak capacity"
                  />
                  <Bar dataKey="trueDemand" name="True demand" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Line dataKey="plannedDemand" name="Planned" stroke="#64748b" strokeWidth={2} dot={false} />
                  <Bar dataKey="production" name="Production" fill="#f97316" radius={[4, 4, 0, 0]} />
                  <Area
                    yAxisId="right"
                    type="monotone"
                    dataKey="inventory"
                    name="Inventory"
                    stroke="#047857"
                    fill="#10b981"
                    fillOpacity={0.12}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-4">
              <label className="block rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex justify-between text-sm font-bold">
                  <span>Peak capacity</span>
                  <span>{peakCapacity}</span>
                </div>
                <input
                  type="range"
                  min={80}
                  max={700}
                  step={10}
                  className="mt-2 w-full"
                  value={peakCapacity}
                  onChange={(e) => setPeak(Number(e.target.value))}
                />
              </label>
              <label className="block rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex justify-between text-sm font-bold">
                  <span>Extra build weeks</span>
                  <span>{productionShift}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={6}
                  step={1}
                  className="mt-2 w-full"
                  value={productionShift}
                  onChange={(e) => setShift(Number(e.target.value))}
                />
                <p className="mt-1 text-xs text-slate-500">Added on top of scenario starting build.</p>
              </label>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="text-sm font-bold">Partner call-off</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(
                    [
                      ["front", "Front-loaded"],
                      ["balanced", "Balanced"],
                      ["back", "Back-loaded"],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setCallOff(mode)}
                      className={`rounded-xl px-3 py-2 text-xs font-bold ${
                        callOff === mode ? "bg-orange-600 text-white" : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="rounded-2xl bg-slate-100 px-4 py-2 text-sm font-bold" onClick={() => setStep(3)}>
              Back
            </button>
            <button
              type="button"
              className="rounded-2xl bg-orange-600 px-5 py-3 text-sm font-bold text-white"
              onClick={() => {
                finalizeRound1();
                setStep(5);
              }}
            >
              View reveal
            </button>
          </div>
        </SectionCard>
      )}

      {step === 5 && outcome && (
        <SectionCard title="Reveal" subtitle="Round 1 system outcome saved for comparison.">
          {merchPortfolio ? (
            <MerchTargetSummaryStrip
              selectedCount={selectedIds.length}
              breakdown={merchPortfolio}
              className="mb-4"
            />
          ) : null}
          {merchPortfolio ? <MerchPortfolioPanel breakdown={merchPortfolio} className="mb-4" /> : null}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <MetricCard label="System score" value={pct(outcome.systemScore)} note="Blended KPI view." />
            <MetricCard label="Merch score" value={pct(outcome.merchScore)} note="Average trend of selected SKUs." />
            <MetricCard label="OTIF" value={pct(outcome.otif)} note="Measured vs weekly bookings." />
            <MetricCard label="Peak inventory" value={wholeNumber(outcome.peakInventory)} note="Max on hand." />
            <MetricCard label="Booking $" value={`$${outcome.bookingDollars.toFixed(1)}M`} note="Sell-in." />
            <MetricCard label="Prebuild weeks" value={`${outcome.prebuildWeeks} wks`} note="Build horizon." />
          </div>
          <div className="mt-4 space-y-2 text-sm leading-7 text-slate-700">
            {outcome.narrative.map((line) => (
              <div key={line}>- {line}</div>
            ))}
          </div>
          <button
            type="button"
            className="mt-4 rounded-2xl bg-slate-900 px-4 py-2 text-sm font-bold text-white"
            onClick={() => setStep(1)}
          >
            Restart Round 1
          </button>
        </SectionCard>
      )}
    </div>
  );
}
