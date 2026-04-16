import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { HeroColorPill } from "@/components/merch/HeroColorPill";
import { SkuEmoji } from "@/components/merch/SkuEmoji";
import { SkuTrendDemandPies } from "@/components/merch/SkuTrendDemandPies";
import { MetricCard } from "@/components/layout/MetricCard";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionCard } from "@/components/layout/SectionCard";
import { PlanningInteractiveChart } from "@/components/planning/PlanningInteractiveChart";
import { SalesMonthMixChart } from "@/components/sales/SalesMonthMixChart";
import { DEFAULT_PARTNER_CALLOFF_SHAPES } from "@/data/partnerCalloffDefaults";
import type { Sku } from "@/data/types";
import { MONTH_BUCKETS, NA_WEEK, WEEKS } from "@/simulation/constants";
import {
  aggregateHistoricalDemand,
  buildSupplyModel,
  computeSalesRows,
  trueDemandFromPartnerCallOff,
  historicalWeeklyUnits,
  isMonthBucketAvailableForLaunch,
  recommendedPlan,
} from "@/simulation/engine";
import { normalizeSeriesTotal, pct, sum, usd, wholeNumber } from "@/simulation/mathUtils";
import { buildRound2DecisionsPayload } from "@/lib/buildDecisionPayload";
import { useSubmitWorkshopOutcome } from "@/hooks/useSubmitWorkshopOutcome";
import { useWorkshopStore } from "@/store/workshopStore";

function TrendPill({ label, tone }: { label: string; tone: "emerald" | "blue" | "amber" | "rose" }) {
  const toneClasses = {
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    blue: "bg-blue-50 text-blue-700 ring-blue-100",
    amber: "bg-amber-50 text-amber-700 ring-amber-100",
    rose: "bg-rose-50 text-rose-700 ring-rose-100",
  }[tone];
  return <div className={`rounded-2xl px-3 py-2 text-xs font-semibold ring-1 ${toneClasses}`}>{label}</div>;
}

function SliderField({
  label,
  value,
  min,
  max,
  step,
  hint,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  hint: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex items-center justify-between gap-3 text-sm font-semibold text-slate-700">
        <span>{label}</span>
        <span>{wholeNumber(value)}</span>
      </div>
      <input
        className="mt-3 w-full"
        type="range"
        min={min}
        max={max}
        step={step ?? 1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className="mt-2 text-xs leading-5 text-slate-500">{hint}</div>
    </div>
  );
}

function BoardColumn({
  label,
  count,
  active,
  onDrop,
  children,
}: {
  label: string;
  count: number;
  active?: boolean;
  onDrop?: () => void;
  children: ReactNode;
}) {
  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      className={`min-h-[340px] rounded-2xl border p-2 transition ${
        active ? "border-orange-300 bg-orange-50" : "border-slate-200 bg-slate-50"
      }`}
    >
      <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.16em] text-slate-600">
        <span>{label}</span>
        <span>{count}</span>
      </div>
      <div className="mt-2 space-y-2">{children}</div>
    </div>
  );
}

function SKUChip({
  sku,
  placementLabel,
  isNA,
  onDragStart,
  onDragEnd,
  onSendToNA,
  onMoveToDefault,
}: {
  sku: Sku;
  placementLabel: string;
  isNA: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onSendToNA: () => void;
  onMoveToDefault: () => void;
}) {
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={isNA ? onMoveToDefault : undefined}
      className={`rounded-2xl border border-slate-200 bg-white p-3 shadow-sm ${isNA ? "cursor-pointer" : "cursor-move"}`}
    >
      <div className="flex w-full flex-col items-center justify-center">
        <SkuEmoji sku={sku} size="md" className="mx-auto" />
      </div>
      <div className="mt-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-bold text-slate-900">{sku.name}</div>
            <div className="text-[10px] uppercase tracking-[0.16em] text-slate-500">{sku.segment}</div>
            <span
              className={`mt-1 inline-block rounded-full px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wide ${
                sku.isCarryover ? "bg-amber-100 text-amber-900" : "bg-sky-100 text-sky-900"
              }`}
            >
              {sku.isCarryover ? "Carryover" : "New"}
            </span>
          </div>
          <HeroColorPill name={sku.heroColor} />
        </div>
        <div className="mt-2">
          <SkuTrendDemandPies trend={sku.trend} demand={sku.demand} />
        </div>
        <div className="mt-2 flex items-start justify-between gap-2">
          <span className="min-w-0 text-[10px] leading-snug text-slate-500">{placementLabel}</span>
          {!isNA ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSendToNA();
              }}
              className="shrink-0 whitespace-nowrap rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600"
            >
              Move to NA
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function Round2Page() {
  const scenario = useWorkshopStore((s) => s.scenario);
  const placements = useWorkshopStore((s) => s.round2Placements);
  const salesEdits = useWorkshopStore((s) => s.round2SalesEdits);
  const planSeries = useWorkshopStore((s) => s.round2PlanSeries);
  const peakCapacity = useWorkshopStore((s) => s.round2PeakCapacity);
  const buildShift = useWorkshopStore((s) => s.round2BuildShift);

  const setPlacement = useWorkshopStore((s) => s.setRound2Placement);
  const setSalesField = useWorkshopStore((s) => s.setRound2SalesField);
  const setRound2SalesMix = useWorkshopStore((s) => s.setRound2SalesMix);
  const clearSalesOverride = useWorkshopStore((s) => s.clearRound2SalesOverride);
  const setPlanWeek = useWorkshopStore((s) => s.setRound2PlanWeek);
  const setPlanSeries = useWorkshopStore((s) => s.setRound2PlanSeries);
  const setPeak = useWorkshopStore((s) => s.setRound2PeakCapacity);
  const setBuild = useWorkshopStore((s) => s.setRound2BuildShift);
  const seedRound2PlanIfEmpty = useWorkshopStore((s) => s.seedRound2PlanIfEmpty);
  const finalizeRound2 = useWorkshopStore((s) => s.finalizeRound2);
  const submitWorkshopOutcome = useSubmitWorkshopOutcome();

  const [draggingSku, setDraggingSku] = useState<string | null>(null);

  useEffect(() => {
    seedRound2PlanIfEmpty();
  }, [seedRound2PlanIfEmpty, placements, salesEdits]);

  const selectedSKUs = useMemo(
    () => (scenario ? scenario.skus.filter((sku) => (placements[sku.skuId] ?? NA_WEEK) !== NA_WEEK) : []),
    [scenario, placements],
  );
  const naSKUs = useMemo(
    () => (scenario ? scenario.skus.filter((sku) => (placements[sku.skuId] ?? NA_WEEK) === NA_WEEK) : []),
    [scenario, placements],
  );

  const merchMetrics = useMemo(() => {
    const launchWeeks = selectedSKUs.map((sku) => placements[sku.skuId] ?? sku.defaultLaunchWeek);
    const avgLaunchWeek = launchWeeks.length ? launchWeeks.reduce((a, b) => a + b, 0) / launchWeeks.length : 0;
    const earlyShare = launchWeeks.length ? launchWeeks.filter((w) => w <= 4).length / launchWeeks.length : 0;
    return { avgLaunchWeek, earlyShare, inPlay: selectedSKUs.length, notInPlay: naSKUs.length };
  }, [selectedSKUs, naSKUs.length, placements]);

  const segmentDemandInputs = useMemo(() => {
    const grouped = new Map<string, number>();
    selectedSKUs.forEach((sku) => {
      const launchWeek = placements[sku.skuId] ?? sku.defaultLaunchWeek;
      const totalForecast = sum(
        WEEKS.map((week) => historicalWeeklyUnits(sku, week, launchWeek)),
      );
      grouped.set(sku.segment, (grouped.get(sku.segment) ?? 0) + totalForecast);
    });
    return Array.from(grouped.entries())
      .map(([segment, units]) => ({ segment, units }))
      .sort((a, b) => b.units - a.units)
      .slice(0, 4);
  }, [selectedSKUs, placements]);

  const salesRows = useMemo(() => {
    if (!scenario) return [];
    return computeSalesRows(selectedSKUs, placements, salesEdits, scenario.salesDefaults);
  }, [scenario, selectedSKUs, placements, salesEdits]);

  const salesTotals = useMemo(() => {
    const monthlyUnits = MONTH_BUCKETS.map((_, index) =>
      salesRows.reduce((total, row) => total + row.monthUnits[index], 0),
    );
    const monthlyDollars = MONTH_BUCKETS.map((_, index) =>
      salesRows.reduce((total, row) => total + row.monthlyDollars[index], 0),
    );
    const totalUnits = sum(monthlyUnits);
    const totalDollars = sum(monthlyDollars);
    return {
      monthlyUnits,
      monthlyDollars,
      weeklyUnits: WEEKS.map((_, index) =>
        salesRows.reduce((total, row) => total + row.weeklyUnits[index], 0),
      ),
      totalUnits,
      totalDollars,
      monthOneShare: totalUnits > 0 ? (monthlyUnits[0] / totalUnits) * 100 : 0,
      averagePrice: totalUnits > 0 ? totalDollars / totalUnits : 0,
    };
  }, [salesRows]);

  const historicalDemand = useMemo(() => {
    if (!scenario) return Array.from({ length: 13 }, () => 0);
    return aggregateHistoricalDemand(selectedSKUs, placements, scenario.historicalBySku);
  }, [scenario, selectedSKUs, placements]);

  const recPlan = useMemo(
    () => recommendedPlan(salesTotals.weeklyUnits, historicalDemand),
    [salesTotals.weeklyUnits, historicalDemand],
  );

  const planningChartData = useMemo(
    () =>
      WEEKS.map((week, index) => ({
        week: `W${week}`,
        raw: salesTotals.weeklyUnits[index],
        historical: historicalDemand[index],
        plan: planSeries[index] ?? 0,
      })),
    [salesTotals.weeklyUnits, historicalDemand, planSeries],
  );

  const planningMetrics = useMemo(() => {
    const rawPeak = Math.max(...salesTotals.weeklyUnits, 0);
    const planPeak = Math.max(...planSeries, 0);
    const peakReduction = rawPeak > 0 ? (1 - planPeak / rawPeak) * 100 : 0;
    const rawGap =
      salesTotals.weeklyUnits.reduce((t, v, i) => t + Math.abs(v - historicalDemand[i]), 0) /
      Math.max(1, WEEKS.length);
    const planGap =
      planSeries.reduce((t, v, i) => t + Math.abs(v - historicalDemand[i]), 0) / Math.max(1, WEEKS.length);
    return { rawPeak, planPeak, peakReduction, rawGap, planGap };
  }, [salesTotals.weeklyUnits, planSeries, historicalDemand]);

  const trueDemand = useMemo(
    () =>
      trueDemandFromPartnerCallOff(salesTotals.weeklyUnits, "balanced", {
        planTotal: sum(planSeries),
      }, scenario?.partnerCallOffShapes ?? DEFAULT_PARTNER_CALLOFF_SHAPES),
    [salesTotals.weeklyUnits, planSeries, scenario?.partnerCallOffShapes],
  );

  const supplyModel = useMemo(
    () => buildSupplyModel(planSeries, trueDemand, peakCapacity, buildShift, "true"),
    [planSeries, trueDemand, peakCapacity, buildShift],
  );

  const moveToNA = (skuId: string) => setPlacement(skuId, NA_WEEK);
  const moveToDefault = (skuId: string) => {
    const sku = scenario?.skuById.get(skuId);
    if (sku) setPlacement(skuId, sku.defaultLaunchWeek);
  };

  if (!scenario) return <div className="text-center text-slate-600">Loading…</div>;

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Round 2"
        title="Integrated planning lab"
        description="Merch, sales, planning, and supply on one surface. Save the outcome when you are ready for the comparison reveal."
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="SKUs in play" value={String(merchMetrics.inPlay)} note="Active on the calendar." />
          <MetricCard label="Booking $" value={usd(salesTotals.totalDollars)} note="From monthly sell-in." />
          <MetricCard label="Planned peak" value={wholeNumber(planningMetrics.planPeak)} note="After planning edits." />
          <MetricCard label="OTIF" value={pct(supplyModel.otif)} note="Vs partner call-off (90% of plan)." />
        </div>
      </PageHeader>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["Merch", "merch"],
            ["Sales", "sales"],
            ["Planning", "planning"],
            ["Supply", "supply"],
          ] as const
        ).map(([label, href]) => (
          <a
            key={href}
            href={`#${href}`}
            className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-orange-300 hover:text-orange-700"
          >
            {label}
          </a>
        ))}
      </div>

      <SectionCard id="merch" title="Merch — first-offer calendar" subtitle="Drag SKUs between weeks or NA.">
        <div className="mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="In play" value={String(merchMetrics.inPlay)} note="On calendar." />
          <MetricCard label="NA" value={String(merchMetrics.notInPlay)} note="Not in assortment." />
          <MetricCard label="Avg first-offer" value={`W${merchMetrics.avgLaunchWeek.toFixed(1)}`} note="Average week." />
          <MetricCard label="Early share" value={pct(merchMetrics.earlyShare * 100)} note="By week 4." />
        </div>
        <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
          <div className="text-sm font-bold text-slate-900">Market pulse</div>
          <div className="mt-2 space-y-1 text-sm leading-7 text-slate-700">
            {scenario.marketPulse.map((m) => (
              <div key={m.order}>{m.message}</div>
            ))}
          </div>
        </div>
        <div className="mt-4 grid gap-2 text-xs font-semibold md:grid-cols-2 xl:grid-cols-4">
          {scenario.trendPills.map((p) => (
            <TrendPill key={p.label} label={p.label} tone={p.tone} />
          ))}
        </div>
        <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_0.9fr]">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-sm font-bold text-slate-900">Demand inputs</div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {segmentDemandInputs.map((entry) => (
                <div key={entry.segment} className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
                  <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
                    {entry.segment}
                  </div>
                  <div className="mt-2 text-xl font-black text-slate-900">{wholeNumber(entry.units)}</div>
                  <div className="mt-1 text-xs text-slate-500">Historical signal implied by merch.</div>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-sm font-bold text-slate-900">Partner comments</div>
            <div className="mt-3 space-y-2">
              {scenario.partnerComments.map((c) => (
                <div
                  key={c.order}
                  className="rounded-2xl bg-slate-50 p-3 text-sm leading-6 text-slate-700 ring-1 ring-slate-200"
                >
                  {c.comment}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-4 overflow-x-auto pb-2">
          <div className="grid min-w-[1850px] grid-cols-14 gap-2">
            <BoardColumn label="NA" count={naSKUs.length} active={draggingSku !== null} onDrop={() => draggingSku && moveToNA(draggingSku)}>
              {naSKUs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-400">
                  Empty
                </div>
              ) : null}
              {naSKUs.map((sku) => (
                <SKUChip
                  key={sku.skuId}
                  sku={sku}
                  placementLabel="Not in play"
                  isNA
                  onDragStart={() => setDraggingSku(sku.skuId)}
                  onDragEnd={() => setDraggingSku(null)}
                  onSendToNA={() => moveToNA(sku.skuId)}
                  onMoveToDefault={() => moveToDefault(sku.skuId)}
                />
              ))}
            </BoardColumn>
            {WEEKS.map((week) => {
              const items = selectedSKUs.filter((sku) => (placements[sku.skuId] ?? NA_WEEK) === week);
              return (
                <BoardColumn
                  key={week}
                  label={`W${week}`}
                  count={items.length}
                  active={draggingSku !== null}
                  onDrop={() => draggingSku && setPlacement(draggingSku, week)}
                >
                  {items.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-400">
                      Drop SKUs
                    </div>
                  ) : null}
                  {items.map((sku) => (
                    <SKUChip
                      key={sku.skuId}
                      sku={sku}
                      placementLabel={`Launch W${week}`}
                      isNA={false}
                      onDragStart={() => setDraggingSku(sku.skuId)}
                      onDragEnd={() => setDraggingSku(null)}
                      onSendToNA={() => moveToNA(sku.skuId)}
                      onMoveToDefault={() => moveToDefault(sku.skuId)}
                    />
                  ))}
                </BoardColumn>
              );
            })}
          </div>
        </div>
      </SectionCard>

      <SectionCard id="sales" title="Sales — monthly sell-in" subtitle="Volume and month mix by SKU.">
        <div className="mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Booked units" value={wholeNumber(salesTotals.totalUnits)} note="Sum of volumes." />
          <MetricCard label="Booking $" value={usd(salesTotals.totalDollars)} note="Wholesale." />
          <MetricCard label="M1 share" value={pct(salesTotals.monthOneShare)} note="Front-load." />
          <MetricCard label="Avg wholesale" value={usd(salesTotals.averagePrice)} note="Blended." />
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
                  <button
                    type="button"
                    onClick={() => clearSalesOverride(row.sku.skuId)}
                    className="rounded-full bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600"
                  >
                    Reset row
                  </button>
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
                      setRound2SalesMix(row.sku.skuId, next.month1, next.month2, next.month3)
                    }
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard id="planning" title="Planning — weekly plan" subtitle="Drag orange points to reshape the plan.">
        <div className="mb-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPlanSeries(salesTotals.weeklyUnits.map((v) => Math.round(v)))}
            className="rounded-full bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700"
          >
            Reset to bookings
          </button>
          <button
            type="button"
            onClick={() => setPlanSeries(recPlan.map((v) => Math.round(v)))}
            className="rounded-full bg-orange-100 px-3 py-2 text-xs font-bold text-orange-700"
          >
            Use suggested plan
          </button>
          <button
            type="button"
            onClick={() => setPlanSeries(historicalDemand.map((v) => Math.round(v)))}
            className="rounded-full bg-blue-100 px-3 py-2 text-xs font-bold text-blue-700"
          >
            Match history
          </button>
          <button
            type="button"
            onClick={() => {
              const bookingTotal = sum(salesTotals.weeklyUnits);
              setPlanSeries(normalizeSeriesTotal(planSeries, bookingTotal).map((v) => Math.round(v)));
            }}
            className="rounded-full border border-orange-200 bg-white px-3 py-2 text-xs font-bold text-orange-800"
          >
            Normalize
          </button>
        </div>
        <div className="mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <MetricCard label="Booking peak" value={wholeNumber(planningMetrics.rawPeak)} note="From sell-in." />
          <MetricCard label="Planned peak" value={wholeNumber(planningMetrics.planPeak)} note="After edits." />
          <MetricCard label="Peak reduction" value={pct(planningMetrics.peakReduction)} note="Vs booking." />
          <MetricCard label="Gap vs history (book)" value={wholeNumber(planningMetrics.rawGap)} note="Avg weekly." />
          <MetricCard label="Gap vs history (plan)" value={wholeNumber(planningMetrics.planGap)} note="Avg weekly." />
        </div>
        <PlanningInteractiveChart data={planningChartData} onChange={setPlanWeek} />
      </SectionCard>

      <SectionCard id="supply" title="Supply chain" subtitle="Capacity and build timing.">
        <div className="mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="OTIF" value={pct(supplyModel.otif)} note="Vs partner call-off (90% of plan)." />
          <MetricCard label="Peak inventory" value={wholeNumber(supplyModel.peakInventory)} note="Max on hand." />
          <MetricCard label="Prebuild units" value={wholeNumber(supplyModel.prebuildUnits)} note="Before week 1." />
          <MetricCard label="Capacity use" value={pct(supplyModel.capacityUtilization)} note="Timeline utilization." />
        </div>
        <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
          <div className="h-[380px] rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={supplyModel.chartData}>
                <CartesianGrid strokeDasharray="2 8" stroke="#f1f5f9" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value) => [wholeNumber(Number(value)), ""]} />
                <Legend />
                <ReferenceLine
                  y={peakCapacity}
                  stroke="#94a3b8"
                  strokeWidth={1}
                  strokeDasharray="4 10"
                  label="Peak cap"
                />
                <Bar dataKey="trueDemand" name="Partner call-off" fill="#3b82f6" radius={[5, 5, 0, 0]} />
                <Line dataKey="plannedDemand" name="Planned" stroke="#64748b" strokeWidth={2.5} dot={false} />
                <Bar dataKey="production" name="Production" fill="#f97316" radius={[5, 5, 0, 0]} />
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
            <SliderField
              label="Peak capacity"
              value={peakCapacity}
              min={80}
              max={700}
              step={10}
              hint="Higher capacity absorbs more peak demand."
              onChange={setPeak}
            />
            <SliderField
              label="Starting build week"
              value={buildShift}
              min={0}
              max={20}
              hint="Weeks of prebuild before the season."
              onChange={setBuild}
            />
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-4 text-sm leading-7 text-slate-700">
              Production follows the plan; OTIF is scored against partner call-off (weekly bookings with balanced timing), scaled to 90% of plan volume.
            </div>
          </div>
        </div>
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={() => {
              finalizeRound2();
              const st = useWorkshopStore.getState();
              const o = st.outcomes.round2;
              if (o && st.scenario) {
                const d = buildRound2DecisionsPayload(st.scenario, st);
                submitWorkshopOutcome(2, o, d);
              } else if (o) {
                submitWorkshopOutcome(2, o);
              }
            }}
            className="rounded-2xl bg-orange-600 px-6 py-3 text-sm font-bold text-white shadow-sm"
          >
            Save Round 2 outcome
          </button>
        </div>
      </SectionCard>
    </div>
  );
}
