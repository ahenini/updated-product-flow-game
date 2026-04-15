import { useMemo, type ReactNode } from 'react';
import { ResponsiveContainer, LineChart, CartesianGrid, XAxis, YAxis, Tooltip, Legend, Line } from 'recharts';

type Scenario = {
  label: string;
  subtitle: string;
  merchScore: number;
  salesScore: number;
  planningScore: number;
  supplyScore: number;
  systemScore: number;
  otif: number;
  peakInventory: number;
  capacityUtilization: number;
  bookingDollars: number;
  stockoutWeeks: number;
  prebuildWeeks: number;
  bookingCurve: number[];
  plannedCurve: number[];
  trueDemandCurve: number[];
  inventoryCurve: number[];
  narrative: string[];
};

type MetricBarPoint = {
  metric: string;
  round1: number;
  round2: number;
  betterWhenLower: boolean;
};

const WEEKS = Array.from({ length: 13 }, (_, index) => `W${index + 1}`);

const scenarios: Record<'round1' | 'round2', Scenario> = {
  round1: {
    label: 'Round 1',
    subtitle: 'Local role optimization',
    merchScore: 86,
    salesScore: 91,
    planningScore: 62,
    supplyScore: 58,
    systemScore: 47,
    otif: 78,
    peakInventory: 840,
    capacityUtilization: 96,
    bookingDollars: 6.4,
    stockoutWeeks: 4,
    prebuildWeeks: 6,
    bookingCurve: [210, 260, 290, 310, 250, 220, 190, 165, 140, 125, 110, 95, 90],
    plannedCurve: [230, 270, 300, 300, 245, 215, 185, 160, 138, 122, 108, 94, 86],
    trueDemandCurve: [120, 140, 175, 210, 235, 240, 228, 210, 190, 170, 152, 136, 120],
    inventoryCurve: [180, 360, 510, 690, 840, 790, 700, 610, 520, 430, 340, 250, 180],
    narrative: [
      'Merch pushes more early launches to avoid missing trends.',
      'Sales front-loads bookings to protect revenue and shelf space.',
      'Planning inherits a spiky demand curve and mostly mirrors it.',
      'Supply starts building early, drives high inventory, and still misses some true demand timing.',
    ],
  },
  round2: {
    label: 'Round 2',
    subtitle: 'Integrated system design',
    merchScore: 78,
    salesScore: 81,
    planningScore: 84,
    supplyScore: 82,
    systemScore: 79,
    otif: 92,
    peakInventory: 420,
    capacityUtilization: 83,
    bookingDollars: 6.1,
    stockoutWeeks: 1,
    prebuildWeeks: 12,
    bookingCurve: [150, 180, 205, 220, 210, 205, 195, 185, 170, 160, 148, 136, 124],
    plannedCurve: [155, 175, 190, 205, 208, 205, 198, 188, 175, 162, 150, 139, 128],
    trueDemandCurve: [118, 135, 162, 186, 205, 214, 212, 201, 186, 171, 156, 143, 130],
    inventoryCurve: [120, 180, 230, 300, 360, 420, 405, 370, 330, 285, 238, 190, 145],
    narrative: [
      'Merch spaces first-offer timing with better context on demand signals.',
      'Sales shapes the monthly sell-in more evenly across the season.',
      'Planning manually adjusts the weekly plan to reduce the peak and align more closely to history.',
      'Supply starts earlier but against a flatter plan, improving OTIF with much lower inventory pressure.',
    ],
  },
};

function usdMillions(value: number) {
  return `$${value.toFixed(1)}M`;
}

function pct(value: number) {
  return `${Math.round(value)}%`;
}

function whole(value: number) {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value);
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

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
      <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">{label}</div>
      <div className="mt-2 text-2xl font-black text-slate-900">{value}</div>
      <div className="mt-1 text-xs leading-5 text-slate-500">{note}</div>
    </div>
  );
}

function ChangeBubbleSvg({ x, y, delta, improved, flat }: { x: number; y: number; delta: number; improved: boolean; flat: boolean }) {
  const arrow = flat ? '->' : delta > 0 ? '^' : 'v';
  const arrowFill = flat ? '#cbd5e1' : improved ? '#84cc16' : '#f87171';
  const arrowText = flat ? '#475569' : improved ? '#14532d' : '#7f1d1d';
  const label = `${Math.abs(Math.round(delta))}%`;
  const bubbleWidth = Math.max(108, label.length * 10 + 54);
  const bubbleHeight = 34;
  const bubbleX = x - bubbleWidth / 2;
  const bubbleY = y - 44;
  const arrowCx = bubbleX + 24;
  const arrowCy = bubbleY + bubbleHeight / 2;

  return (
    <g>
      <rect x={bubbleX} y={bubbleY} width={bubbleWidth} height={bubbleHeight} rx={17} fill="#ffffff" stroke="#e2e8f0" strokeWidth={1.5} />
      <circle cx={arrowCx} cy={arrowCy} r={13} fill={arrowFill} />
      <text x={arrowCx} y={arrowCy + 5} textAnchor="middle" fontSize="15" fontWeight="700" fill={arrowText}>{arrow}</text>
      <text x={bubbleX + 52} y={bubbleY + 22} textAnchor="start" fontSize="13" fontWeight="700" fill="#0f172a">{label}</text>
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
      <svg viewBox={`0 0 ${width} ${height}`} className="min-w-[980px] w-full">
        {[0, 45, 90, 135, 180].map((tick) => {
          const y = valueToY(tick);
          return (
            <g key={tick}>
              <line x1={margin.left} x2={width - margin.right} y1={y} y2={y} stroke="#e2e8f0" strokeDasharray="3 3" />
              <text x={margin.left - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#64748b">{tick}%</text>
            </g>
          );
        })}

        <line x1={margin.left} x2={width - margin.right} y1={valueToY(100)} y2={valueToY(100)} stroke="#64748b" strokeDasharray="5 5" />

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
              <text x={cx} y={height - 16} textAnchor="middle" fontSize="11" fill="#475569">{entry.metric}</text>
            </g>
          );
        })}
      </svg>
      <div className="mt-3 flex items-center justify-center gap-5 text-sm">
        <div className="flex items-center gap-2 text-slate-500"><span className="h-3 w-3 rounded-sm bg-slate-300" />Round 1 baseline</div>
        <div className="flex items-center gap-2 text-orange-600"><span className="h-3 w-3 rounded-sm bg-orange-400" />Round 2 vs Round 1</div>
      </div>
    </div>
  );
}

export default function NikeRoundComparisonView() {
  const metricBars = useMemo<MetricBarPoint[]>(() => [
    { metric: 'OTIF', round1: 100, round2: (scenarios.round2.otif / scenarios.round1.otif) * 100, betterWhenLower: false },
    { metric: 'Peak inventory', round1: 100, round2: (scenarios.round2.peakInventory / scenarios.round1.peakInventory) * 100, betterWhenLower: true },
    { metric: 'Capacity use', round1: 100, round2: (scenarios.round2.capacityUtilization / scenarios.round1.capacityUtilization) * 100, betterWhenLower: true },
    { metric: 'Stockout weeks', round1: 100, round2: (scenarios.round2.stockoutWeeks / scenarios.round1.stockoutWeeks) * 100, betterWhenLower: true },
    { metric: 'System score', round1: 100, round2: (scenarios.round2.systemScore / scenarios.round1.systemScore) * 100, betterWhenLower: false },
  ], []);

  const inventoryData = useMemo(() => WEEKS.map((week, index) => ({ week, round1: scenarios.round1.inventoryCurve[index], round2: scenarios.round2.inventoryCurve[index] })), []);
  const lineData = useMemo(() => WEEKS.map((week, index) => ({
    week,
    round1Booking: scenarios.round1.bookingCurve[index],
    round1Plan: scenarios.round1.plannedCurve[index],
    round1True: scenarios.round1.trueDemandCurve[index],
    round2Booking: scenarios.round2.bookingCurve[index],
    round2Plan: scenarios.round2.plannedCurve[index],
    round2True: scenarios.round2.trueDemandCurve[index],
  })), []);

  const round1 = scenarios.round1;
  const round2 = scenarios.round2;

  return (
    <div className="min-h-screen bg-slate-100 p-6 text-slate-900">
      <div className="mx-auto max-w-7xl space-y-6">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="inline-flex rounded-full bg-blue-100 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Comparison page</div>
          <h1 className="mt-3 text-3xl font-black tracking-tight">Round 1 vs Round 2</h1>
          <p className="mt-2 max-w-4xl text-sm leading-7 text-slate-600">Use this page as the workshop reveal: compare role behavior, system performance, and time-based demand and inventory outcomes between the baseline incentive structure and the integrated planning redesign.</p>
        </section>

        <div className="grid gap-6 xl:grid-cols-2">
          <Card title="Round 1 snapshot" subtitle={round1.subtitle}>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <Metric label="System score" value={pct(round1.systemScore)} note="Overall system performance." />
              <Metric label="OTIF" value={pct(round1.otif)} note="Served against true demand." />
              <Metric label="Peak inventory" value={whole(round1.peakInventory)} note="Highest inventory carried." />
              <Metric label="Capacity use" value={pct(round1.capacityUtilization)} note="Peak-capacity utilization." />
              <Metric label="Booking $" value={usdMillions(round1.bookingDollars)} note="Total sell-in dollars." />
              <Metric label="Starting build" value={`${round1.prebuildWeeks} wks`} note="Weeks before season start." />
            </div>
            <div className="mt-4 space-y-2 text-sm leading-7 text-slate-700">{round1.narrative.map((line) => <div key={line}>- {line}</div>)}</div>
          </Card>

          <Card title="Round 2 snapshot" subtitle={round2.subtitle}>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <Metric label="System score" value={pct(round2.systemScore)} note="Overall system performance." />
              <Metric label="OTIF" value={pct(round2.otif)} note="Served against true demand." />
              <Metric label="Peak inventory" value={whole(round2.peakInventory)} note="Highest inventory carried." />
              <Metric label="Capacity use" value={pct(round2.capacityUtilization)} note="Peak-capacity utilization." />
              <Metric label="Booking $" value={usdMillions(round2.bookingDollars)} note="Total sell-in dollars." />
              <Metric label="Starting build" value={`${round2.prebuildWeeks} wks`} note="Weeks before season start." />
            </div>
            <div className="mt-4 space-y-2 text-sm leading-7 text-slate-700">{round2.narrative.map((line) => <div key={line}>- {line}</div>)}</div>
          </Card>
        </div>

        <Card title="System metrics comparison" subtitle="Round 1 is normalized to 100% for each KPI, so Round 2 shows relative change against the baseline.">
          <div className="min-h-[360px]">
            <SystemMetricsChart data={metricBars} />
          </div>
        </Card>

        <Card title="Inventory by week" subtitle="Shows how much earlier build and flatter demand change inventory pressure.">
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={inventoryData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="week" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value: number) => whole(value)} />
                <Legend />
                <Line type="monotone" dataKey="round1" name="Round 1 inventory" stroke="#94a3b8" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="round2" name="Round 2 inventory" stroke="#ea580c" strokeWidth={3} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Demand shape comparison" subtitle="Compare bookings, planned demand, and true demand across the season.">
          <div className="h-[360px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lineData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="week" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value: number) => whole(value)} />
                <Legend />
                <Line type="monotone" dataKey="round1Booking" name="R1 booking" stroke="#cbd5e1" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="round1Plan" name="R1 plan" stroke="#94a3b8" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="round1True" name="R1 true demand" stroke="#64748b" strokeDasharray="5 4" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="round2Booking" name="R2 booking" stroke="#fdba74" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="round2Plan" name="R2 plan" stroke="#ea580c" strokeWidth={3} dot={false} />
                <Line type="monotone" dataKey="round2True" name="R2 true demand" stroke="#f97316" strokeDasharray="5 4" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
}
