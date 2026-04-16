import { useMemo, type ReactNode } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { MetricCard } from "@/components/layout/MetricCard";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionCard } from "@/components/layout/SectionCard";
import { resolveComparisonPair } from "@/data/comparisonFallback";
import type { RoundOutcome } from "@/data/types";
import { useWorkshopStore } from "@/store/workshopStore";

const WEEKS = Array.from({ length: 13 }, (_, index) => `W${index + 1}`);

function usdMillions(value: number) {
  return `$${value.toFixed(1)}M`;
}

function pct(value: number) {
  return `${Math.round(value)}%`;
}

function whole(value: number) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

type MetricBarPoint = {
  metric: string;
  round1: number;
  round2: number;
  betterWhenLower: boolean;
};

function ChangeBubbleSvg({
  x,
  y,
  delta,
  improved,
  flat,
}: {
  x: number;
  y: number;
  delta: number;
  improved: boolean;
  flat: boolean;
}) {
  const arrow = flat ? "->" : delta > 0 ? "^" : "v";
  const arrowFill = flat ? "#cbd5e1" : improved ? "#84cc16" : "#f87171";
  const arrowText = flat ? "#475569" : improved ? "#14532d" : "#7f1d1d";
  const label = `${Math.abs(Math.round(delta))}%`;
  const bubbleWidth = Math.max(108, label.length * 10 + 54);
  const bubbleHeight = 34;
  const bubbleX = x - bubbleWidth / 2;
  const bubbleY = y - 44;
  const arrowCx = bubbleX + 24;
  const arrowCy = bubbleY + bubbleHeight / 2;

  return (
    <g>
      <rect
        x={bubbleX}
        y={bubbleY}
        width={bubbleWidth}
        height={bubbleHeight}
        rx={17}
        fill="#ffffff"
        stroke="#e2e8f0"
        strokeWidth={1.5}
      />
      <circle cx={arrowCx} cy={arrowCy} r={13} fill={arrowFill} />
      <text x={arrowCx} y={arrowCy + 5} textAnchor="middle" fontSize="15" fontWeight="700" fill={arrowText}>
        {arrow}
      </text>
      <text x={bubbleX + 52} y={bubbleY + 22} textAnchor="start" fontSize="13" fontWeight="700" fill="#0f172a">
        {label}
      </text>
    </g>
  );
}

function SystemMetricsChart({ data }: { data: MetricBarPoint[] }) {
  const width = 980;
  const height = 340;
  const margin = { top: 56, right: 28, bottom: 48, left: 56 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const maxValue = Math.max(180, ...data.flatMap((d) => [d.round1, d.round2]));
  const groupWidth = plotWidth / data.length;
  const barWidth = Math.min(44, groupWidth * 0.34);

  function valueToY(value: number) {
    return margin.top + plotHeight - (value / maxValue) * plotHeight;
  }

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="min-w-[980px] w-full" role="img" aria-label="System metrics comparison">
        {[0, 45, 90, 135, 180].map((tick) => {
          const y = valueToY(tick);
          return (
            <g key={tick}>
              <line
                x1={margin.left}
                x2={width - margin.right}
                y1={y}
                y2={y}
                stroke="#f1f5f9"
                strokeWidth={1}
                strokeDasharray="5 10"
              />
              <text x={margin.left - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#64748b">
                {tick}%
              </text>
            </g>
          );
        })}

        <line
          x1={margin.left}
          x2={width - margin.right}
          y1={valueToY(100)}
          y2={valueToY(100)}
          stroke="#94a3b8"
          strokeWidth={1}
          strokeDasharray="6 10"
        />

        {data.map((entry, index) => {
          const cx = margin.left + groupWidth * index + groupWidth / 2;
          const r1Height = (entry.round1 / maxValue) * plotHeight;
          const r2Height = (entry.round2 / maxValue) * plotHeight;
          const r1Y = margin.top + plotHeight - r1Height;
          const r2Y = margin.top + plotHeight - r2Height;
          const delta = entry.round2 - 100;
          const improved = entry.betterWhenLower ? delta < 0 : delta > 0;
          const flat = Math.abs(delta) < 0.5;
          const bubbleAnchorY = Math.min(r1Y, r2Y);

          return (
            <g key={entry.metric}>
              <rect x={cx - barWidth - 2} y={r1Y} width={barWidth} height={r1Height} rx={6} fill="#cbd5e1" />
              <rect x={cx + 2} y={r2Y} width={barWidth} height={r2Height} rx={6} fill="#fb923c" />
              <ChangeBubbleSvg x={cx + 2 + barWidth / 2} y={bubbleAnchorY} delta={delta} improved={improved} flat={flat} />
              <text x={cx} y={height - 16} textAnchor="middle" fontSize="11" fill="#475569">
                {entry.metric}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mt-3 flex items-center justify-center gap-5 text-sm">
        <div className="flex items-center gap-2 text-slate-500">
          <span className="h-3 w-3 rounded-sm bg-slate-300" />
          Round 1 baseline
        </div>
        <div className="flex items-center gap-2 text-orange-600">
          <span className="h-3 w-3 rounded-sm bg-orange-400" />
          Round 2 vs Round 1
        </div>
      </div>
    </div>
  );
}

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4">
        <div className="text-lg font-black text-slate-900">{title}</div>
        {subtitle ? <div className="mt-1 text-sm text-slate-600">{subtitle}</div> : null}
      </div>
      {children}
    </section>
  );
}

function buildMetricBars(r1: RoundOutcome, r2: RoundOutcome): MetricBarPoint[] {
  const safeDiv = (a: number, b: number) => {
    const denom = Math.max(1e-6, b);
    return (a / denom) * 100;
  };
  return [
    { metric: "OTIF", round1: 100, round2: safeDiv(r2.otif, r1.otif), betterWhenLower: false },
    {
      metric: "Peak inventory",
      round1: 100,
      round2: safeDiv(r2.peakInventory, r1.peakInventory),
      betterWhenLower: true,
    },
    {
      metric: "Peak capacity",
      round1: 100,
      round2: safeDiv(r2.peakCapacityUnits, r1.peakCapacityUnits),
      betterWhenLower: true,
    },
    {
      metric: "Stockout weeks",
      round1: 100,
      round2: safeDiv(r2.stockoutWeeks, r1.stockoutWeeks),
      betterWhenLower: true,
    },
    {
      metric: "System score",
      round1: 100,
      round2: safeDiv(r2.systemScore, r1.systemScore),
      betterWhenLower: false,
    },
  ];
}

export function ComparisonPage() {
  const scenario = useWorkshopStore((s) => s.scenario);
  const outcomes = useWorkshopStore((s) => s.outcomes);

  const pair = useMemo(() => resolveComparisonPair(scenario, outcomes), [scenario, outcomes]);

  const metricBars = useMemo(() => (pair ? buildMetricBars(pair.round1, pair.round2) : []), [pair]);

  const inventoryData = useMemo(
    () =>
      pair
        ? WEEKS.map((week, index) => ({
            week,
            round1: pair.round1.inventoryCurve[index],
            round2: pair.round2.inventoryCurve[index],
          }))
        : [],
    [pair],
  );

  const lineData = useMemo(
    () =>
      pair
        ? WEEKS.map((week, index) => ({
            week,
            round1Booking: pair.round1.bookingCurve[index],
            round1Plan: pair.round1.plannedCurve[index],
            round1True: pair.round1.trueDemandCurve[index],
            round2Booking: pair.round2.bookingCurve[index],
            round2Plan: pair.round2.plannedCurve[index],
            round2True: pair.round2.trueDemandCurve[index],
          }))
        : [],
    [pair],
  );

  if (!pair) {
    return (
      <div className="space-y-4">
        <PageHeader
          badge="Comparison"
          title="Round 1 vs Round 2"
          description="Finalize both rounds (or rely on bundled comparison CSVs) to populate this view."
        />
        <SectionCard title="Nothing to compare yet" subtitle="Run simulations or load comparison_snapshot.csv + comparison_curves.csv.">
          <p className="text-sm text-slate-600">
            Save outcomes from Round 1 and Round 2, or ensure optional comparison CSVs are present in /public/data.
          </p>
        </SectionCard>
      </div>
    );
  }

  const round1 = pair.round1;
  const round2 = pair.round2;

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Comparison page"
        title="Round 1 vs Round 2"
        description="Compare incentives, system performance, and seasonal demand and inventory shapes."
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Round 1 snapshot" subtitle={round1.subtitle}>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Metric label="System score" value={pct(round1.systemScore)} note="Overall performance." />
            <Metric label="OTIF" value={pct(round1.otif)} note="Vs partner call-off (90% of plan)." />
            <Metric label="Peak inventory" value={whole(round1.peakInventory)} note="Max on hand." />
            <Metric label="Peak capacity" value={whole(round1.peakCapacityUnits)} note="Units per week (slider)." />
            <Metric label="Booking $" value={usdMillions(round1.bookingDollars)} note="Sell-in." />
            <Metric label="Starting build" value={`${round1.prebuildWeeks} wks`} note="Prebuild horizon." />
          </div>
          <div className="mt-4 space-y-2 text-sm leading-7 text-slate-700">
            {round1.narrative.map((line) => (
              <div key={line}>- {line}</div>
            ))}
          </div>
        </Card>

        <Card title="Round 2 snapshot" subtitle={round2.subtitle}>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Metric label="System score" value={pct(round2.systemScore)} note="Overall performance." />
            <Metric label="OTIF" value={pct(round2.otif)} note="Vs partner call-off (90% of plan)." />
            <Metric label="Peak inventory" value={whole(round2.peakInventory)} note="Max on hand." />
            <Metric label="Peak capacity" value={whole(round2.peakCapacityUnits)} note="Units per week (slider)." />
            <Metric label="Booking $" value={usdMillions(round2.bookingDollars)} note="Sell-in." />
            <Metric label="Starting build" value={`${round2.prebuildWeeks} wks`} note="Prebuild horizon." />
          </div>
          <div className="mt-4 space-y-2 text-sm leading-7 text-slate-700">
            {round2.narrative.map((line) => (
              <div key={line}>- {line}</div>
            ))}
          </div>
        </Card>
      </div>

      <SectionCard
        title="System metrics comparison"
        subtitle="Round 1 is normalized to 100% per KPI; Round 2 shows relative change."
      >
        <div className="min-h-[360px]">
          <SystemMetricsChart data={metricBars} />
        </div>
      </SectionCard>

      <SectionCard title="Inventory by week" subtitle="Inventory pressure across the season.">
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={inventoryData}>
              <CartesianGrid strokeDasharray="2 8" stroke="#f1f5f9" />
              <XAxis dataKey="week" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(value) => whole(Number(value))} />
              <Legend />
              <Line type="monotone" dataKey="round1" name="Round 1 inventory" stroke="#94a3b8" strokeWidth={2.5} dot={false} />
              <Line type="monotone" dataKey="round2" name="Round 2 inventory" stroke="#ea580c" strokeWidth={3} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </SectionCard>

      <SectionCard title="Demand shape comparison" subtitle="Bookings, plan, and true demand.">
        <div className="h-[360px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={lineData}>
              <CartesianGrid strokeDasharray="2 8" stroke="#f1f5f9" />
              <XAxis dataKey="week" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(value) => whole(Number(value))} />
              <Legend />
              <Line type="monotone" dataKey="round1Booking" name="R1 booking" stroke="#cbd5e1" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="round1Plan" name="R1 plan" stroke="#94a3b8" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="round1True" name="R1 true demand" stroke="#64748b" strokeDasharray="6 6" strokeWidth={1.5} dot={false} />
              <Line type="monotone" dataKey="round2Booking" name="R2 booking" stroke="#fdba74" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="round2Plan" name="R2 plan" stroke="#ea580c" strokeWidth={3} dot={false} />
              <Line type="monotone" dataKey="round2True" name="R2 true demand" stroke="#f97316" strokeDasharray="6 6" strokeWidth={1.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </SectionCard>
    </div>
  );
}

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return <MetricCard label={label} value={value} note={note} />;
}
