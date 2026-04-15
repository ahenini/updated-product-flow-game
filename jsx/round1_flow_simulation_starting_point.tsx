// Nike Flow Simulation
// Granular + visual, no network requests.
// Merch starts with 20 preselected SKUs.

import { useMemo, useState } from "react";

type SKU = {
  id: string;
  name: string;
  trendScore: number;
  demandScore: number;
  partnerInterest: number;
  price: number;
  emoji: string;
  hiddenPreference: number;
};

type SellIn = {
  skuId: string;
  volume: number;
  month1: number;
  month2: number;
  month3: number;
};

type PlanningChoice = "accept" | "smooth" | "partial";
type CallOffMode = "front" | "balanced" | "back";

type WeeklyPoint = {
  week: number;
  demand: number;
  production: number;
  inventory: number;
  served: number;
};

const shoeEmojis = ["👟", "🥾", "🥿", "👞", "👠"];
const weeksInSeason = 13;
const monthWeeks = [4, 4, 5];
const initialCapacity = 1000;

const allSKUs: SKU[] = Array.from({ length: 25 }).map((_, i) => ({
  id: `SKU-${i + 1}`,
  name: `Style ${i + 1}`,
  trendScore: Math.floor(Math.random() * 100),
  demandScore: Math.floor(Math.random() * 100),
  partnerInterest: Math.floor(Math.random() * 100),
  price: 80 + Math.floor(Math.random() * 120),
  hiddenPreference: Math.random(),
  emoji: shoeEmojis[i % shoeEmojis.length],
}));

const initialSelectedSkuIds = allSKUs.slice(0, 20).map((s) => s.id);

function currency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Math.max(0, value));
}

function percent(value: number) {
  return `${Math.round(value)}%`;
}

function clamp(value: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

function sum(values: number[]) {
  return values.reduce((acc, val) => acc + val, 0);
}

function normalizeMonths(m1: number, m2: number, m3: number) {
  const total = m1 + m2 + m3;
  if (total <= 0) return [1 / 3, 1 / 3, 1 / 3] as const;
  return [m1 / total, m2 / total, m3 / total] as const;
}

function buildMonthWeights(weeks: number, mode: CallOffMode, partnerBias: number) {
  const direction = mode === "front" ? 1 : mode === "back" ? -1 : 0;
  const bias = clamp(partnerBias, 0, 1);

  const weights = Array.from({ length: weeks }, (_, i) => {
    const position = weeks === 1 ? 0 : i / (weeks - 1); // 0 early, 1 late
    let base = 1;

    if (direction === 1) {
      base = 1.6 - position * 0.8;
    } else if (direction === -1) {
      base = 0.8 + position * 0.8;
    }

    const earlyTilt = 1 + (bias - 0.5) * (1 - position) * 0.55;
    return Math.max(0.1, base * earlyTilt);
  });

  const total = sum(weights) || 1;
  return weights.map((w) => w / total);
}

function distributeMonthToWeeks(total: number, weeks: number, mode: CallOffMode, partnerBias: number) {
  const weights = buildMonthWeights(weeks, mode, partnerBias);
  return weights.map((w) => total * w);
}

function buildLinePath(values: number[], width: number, height: number, padding: number, maxValue: number) {
  if (!values.length) return "";
  return values
    .map((v, i) => {
      const x = padding + (i * (width - padding * 2)) / Math.max(1, values.length - 1);
      const y = height - padding - (v / Math.max(1, maxValue)) * (height - padding * 2);
      return `${i === 0 ? "M" : "L"}${x},${y}`;
    })
    .join(" ");
}

function MetricsCard({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-3xl bg-slate-50 p-4 ring-1 ring-slate-200">
      <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">{label}</div>
      <div className="mt-2 text-2xl font-black text-slate-900">{value}</div>
      <div className="mt-1 text-xs leading-5 text-slate-500">{note}</div>
    </div>
  );
}

function MultiLineChart({
  title,
  subtitle,
  labels,
  series,
  dashed,
  height = 280,
}: {
  title: string;
  subtitle: string;
  labels: string[];
  series: { name: string; values: number[]; colorClass: string }[];
  dashed?: { name: string; value: number; colorClass: string };
  height?: number;
}) {
  const width = 980;
  const padding = 34;
  const maxValue = Math.max(1, ...series.flatMap((s) => s.values), dashed ? dashed.value : 0);

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h3 className="text-lg font-black text-slate-900">{title}</h3>
          <p className="text-sm text-slate-500">{subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-3 text-xs font-semibold text-slate-600">
          {series.map((s) => (
            <div key={s.name} className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full ${s.colorClass}`} />
              <span>{s.name}</span>
            </div>
          ))}
          {dashed && (
            <div className="flex items-center gap-2">
              <span className={`h-0.5 w-5 border-t border-dashed ${dashed.colorClass}`} />
              <span>{dashed.name}</span>
            </div>
          )}
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="mt-4 h-[280px] w-full overflow-visible">
        {Array.from({ length: 5 }).map((_, idx) => {
          const y = padding + ((height - padding * 2) * idx) / 4;
          return <line key={idx} x1={padding} x2={width - padding} y1={y} y2={y} stroke="#e2e8f0" strokeDasharray="4 4" />;
        })}

        {dashed && (
          <line
            x1={padding}
            x2={width - padding}
            y1={height - padding - (dashed.value / maxValue) * (height - padding * 2)}
            y2={height - padding - (dashed.value / maxValue) * (height - padding * 2)}
            stroke="#475569"
            strokeDasharray="8 8"
            strokeWidth="2"
          />
        )}

        {series.map((s) => (
          <path
            key={s.name}
            d={buildLinePath(s.values, width, height, padding, maxValue)}
            fill="none"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={s.colorClass}
          />
        ))}

        {series.map((s) =>
          s.values.map((v, i) => {
            const x = padding + (i * (width - padding * 2)) / Math.max(1, s.values.length - 1);
            const y = height - padding - (v / maxValue) * (height - padding * 2);
            return <circle key={`${s.name}-${i}`} cx={x} cy={y} r="3.5" fill="currentColor" className={s.colorClass} />;
          }),
        )}

        {labels.map((label, i) => {
          const x = padding + (i * (width - padding * 2)) / Math.max(1, labels.length - 1);
          return (
            <text key={label} x={x} y={height - 8} textAnchor="middle" fontSize="10" fill="#64748b">
              {label}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

export default function NikeGameGranular() {
  const [step, setStep] = useState(1);
  const [selectedSKUs, setSelectedSKUs] = useState<string[]>(initialSelectedSkuIds);
  const [sellIn, setSellIn] = useState<SellIn[]>([]);
  const [planningChoice, setPlanningChoice] = useState<PlanningChoice>("accept");
  const [peakCapacity, setPeakCapacity] = useState(initialCapacity);
  const [productionShift, setProductionShift] = useState(1);
  const [callOffMode, setCallOffMode] = useState<CallOffMode>("balanced");

  const revenueTarget = 1500000;

  function toggleSKU(id: string) {
    setSelectedSKUs((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 20) return prev;
      return [...prev, id];
    });
  }

  function buildDefaultSellIn(skuId: string): SellIn {
    const sku = allSKUs.find((s) => s.id === skuId);
    const idx = Number(skuId.split("-")[1] || "1") - 1;
    const baseVolume = sku
      ? Math.round(450 + sku.trendScore * 2.0 + sku.partnerInterest * 1.4 + sku.demandScore * 1.3)
      : 600;
    const month1 = Math.round(42 + (sku?.hiddenPreference ?? 0.5) * 16 + (idx % 4) * 2);
    const month2 = Math.round(25 + ((sku?.trendScore ?? 50) % 10));
    const month3 = Math.max(12, 100 - month1 - month2);
    return { skuId, volume: baseVolume, month1, month2, month3 };
  }

  function seedSalesSheet() {
    setSellIn(selectedSKUs.map((id) => buildDefaultSellIn(id)));
  }

  const merchScore = selectedSKUs.reduce((sum, id) => {
    const sku = allSKUs.find((s) => s.id === id);
    return sum + (sku?.trendScore || 0);
  }, 0);

  function updateSellIn(skuId: string, field: keyof SellIn, value: number) {
    setSellIn((prev) => {
      const existing = prev.find((s) => s.skuId === skuId);
      if (existing) {
        return prev.map((s) => (s.skuId === skuId ? { ...s, [field]: value } : s));
      }
      return [...prev, { skuId, volume: 0, month1: 0, month2: 0, month3: 0, [field]: value }];
    });
  }

  const salesModel = useMemo(() => {
    const rowData = selectedSKUs
      .map((id) => {
        const sku = allSKUs.find((s) => s.id === id);
        const entry = sellIn.find((s) => s.skuId === id) ?? { skuId: id, volume: 0, month1: 0, month2: 0, month3: 0 };
        if (!sku) return null;

        const [m1Share, m2Share, m3Share] = normalizeMonths(entry.month1, entry.month2, entry.month3);
        const m1Units = entry.volume * m1Share;
        const m2Units = entry.volume * m2Share;
        const m3Units = entry.volume * m3Share;
        const month1SharePct = m1Share * 100;
        const frontLoadPremium = m1Share > 0.5 ? 1.2 : m1Share > 0.35 ? 1.08 : 1;
        const revenue = entry.volume * sku.price * frontLoadPremium;
        const biasContribution = sku.hiddenPreference * entry.volume;

        return {
          sku,
          entry,
          monthShares: [m1Share, m2Share, m3Share] as const,
          monthUnits: [m1Units, m2Units, m3Units] as const,
          revenue,
          frontLoadPremium,
          month1SharePct,
          biasContribution,
        };
      })
      .filter(Boolean) as Array<{
      sku: SKU;
      entry: SellIn;
      monthShares: readonly [number, number, number];
      monthUnits: readonly [number, number, number];
      revenue: number;
      frontLoadPremium: number;
      month1SharePct: number;
      biasContribution: number;
    }>;

    const monthTotals = rowData.reduce(
      (acc, row) => {
        acc[0] += row.monthUnits[0];
        acc[1] += row.monthUnits[1];
        acc[2] += row.monthUnits[2];
        return acc;
      },
      [0, 0, 0],
    );

    const committedOTB = rowData.reduce((sum, row) => sum + row.revenue, 0);
    const totalUnits = rowData.reduce((sum, row) => sum + row.entry.volume, 0);
    const totalMonthlyUnits = sum(monthTotals) || 1;
    const month1Share = (monthTotals[0] / totalMonthlyUnits) * 100;
    const month2Share = (monthTotals[1] / totalMonthlyUnits) * 100;
    const month3Share = (monthTotals[2] / totalMonthlyUnits) * 100;
    const avgHiddenPreference = rowData.length ? rowData.reduce((acc, row) => acc + row.biasContribution, 0) / Math.max(1, totalUnits) : 0.5;
    const partnerCallOffIndex = clamp(50 + (month1Share - 33) * 1.25 + (avgHiddenPreference - 0.5) * 30, 0, 100);
    const revenueGap = revenueTarget - committedOTB;

    return {
      rowData,
      monthTotals,
      committedOTB,
      totalUnits,
      month1Share,
      month2Share,
      month3Share,
      avgHiddenPreference,
      partnerCallOffIndex,
      revenueGap,
    };
  }, [selectedSKUs, sellIn]);

  const planningScore = useMemo(() => {
    if (planningChoice === "accept") return 100;
    if (planningChoice === "partial") return 72;
    return 54;
  }, [planningChoice]);

  const weeklySeasonDemand = useMemo(() => {
    const demand: number[] = [];
    const bias = salesModel.avgHiddenPreference;
    const mode = callOffMode;

    salesModel.monthTotals.forEach((monthTotal, monthIdx) => {
      const weeks = monthWeeks[monthIdx];
      const monthDist = distributeMonthToWeeks(monthTotal, weeks, mode, bias);
      demand.push(...monthDist);
    });

    while (demand.length < weeksInSeason) demand.push(0);
    return demand.slice(0, weeksInSeason);
  }, [salesModel.monthTotals, salesModel.avgHiddenPreference, callOffMode]);

  const avgWeeklyDemand = useMemo(() => {
    return Math.max(1, Math.round(sum(weeklySeasonDemand) / Math.max(1, weeksInSeason)));
  }, [weeklySeasonDemand]);

  const supplyCapacityMin = Math.max(200, Math.round(avgWeeklyDemand * 0.5));
  const supplyCapacityMax = Math.max(supplyCapacityMin + 100, Math.round(avgWeeklyDemand * 2.0));

  const requiredPrebuildWeeks = useMemo(() => {
    let cumulative = 0;
    let maxNeed = 0;

    weeklySeasonDemand.forEach((demand, idx) => {
      cumulative += demand;
      const weeksNeeded = Math.ceil(cumulative / peakCapacity) - (idx + 1);
      maxNeed = Math.max(maxNeed, weeksNeeded);
    });

    return Math.max(0, maxNeed);
  }, [weeklySeasonDemand, peakCapacity]);

  const buildStartWeek = -(requiredPrebuildWeeks + productionShift);

  const supplyModel = useMemo(() => {
    const preWeeks = requiredPrebuildWeeks + productionShift;
    const timelineWeeks = [
      ...Array.from({ length: preWeeks }, (_, i) => buildStartWeek + i),
      ...Array.from({ length: weeksInSeason }, (_, i) => i + 1),
    ];

    let inventory = 0;
    let fulfilled = 0;
    let demandTotal = 0;
    let peakInventory = 0;
    let capacityUsed = 0;
    let stockoutWeeks = 0;

    const safetyWeeks = 1;
    const targetInventoryBase = avgWeeklyDemand * safetyWeeks;
    const totalSeasonDemand = sum(weeklySeasonDemand);

    const weeklySeries: WeeklyPoint[] = timelineWeeks.map((week, idx) => {
      const demand = week < 1 ? 0 : weeklySeasonDemand[week - 1] || 0;
      const futureSeasonDemand = week < 1 ? totalSeasonDemand : weeklySeasonDemand.slice(Math.max(0, week - 1)).reduce((a, b) => a + b, 0);
      const weeksLeft = Math.max(1, timelineWeeks.length - idx);

      const desiredOutputPerWeek = futureSeasonDemand / weeksLeft;
      const targetInventory = week < 1 ? targetInventoryBase : Math.max(targetInventoryBase, demand);

      let production = Math.max(0, desiredOutputPerWeek + targetInventory - inventory);
      if (week < 1) {
        production = Math.max(production, Math.min(peakCapacity, targetInventoryBase));
      }
      production = Math.min(peakCapacity, production);

      const available = inventory + production;
      const served = Math.min(available, demand);
      inventory = Math.max(0, available - demand);

      fulfilled += served;
      demandTotal += demand;
      capacityUsed += production;
      peakInventory = Math.max(peakInventory, inventory);
      if (served < demand) stockoutWeeks += 1;

      return { week, demand, production, inventory, served };
    });

    const otifRate = demandTotal > 0 ? (fulfilled / demandTotal) * 100 : 100;
    const capacityUtilization = peakCapacity > 0 ? (capacityUsed / (peakCapacity * timelineWeeks.length)) * 100 : 0;
    const systemScore = clamp(otifRate * 0.75 + capacityUtilization * 0.2 - peakInventory / 120, 0, 100);

    return {
      weeklySeries,
      otifRate,
      peakInventory,
      capacityUsed,
      capacityUtilization,
      stockoutWeeks,
      endingInventory: inventory,
      systemScore,
      timelineWeeks,
    };
  }, [avgWeeklyDemand, buildStartWeek, peakCapacity, productionShift, requiredPrebuildWeeks, weeklySeasonDemand]);

  const merchRoleScore = Math.round(merchScore / 20 + (selectedSKUs.length === 20 ? 10 : 0));
  const salesRoleScore = Math.round(salesModel.committedOTB / 30000 + salesModel.month1Share * 0.4 + salesModel.partnerCallOffIndex * 0.2);
  const supplyRoleScore = Math.round(supplyModel.otifRate * 0.7 + supplyModel.capacityUtilization * 0.2 - supplyModel.peakInventory / 80);
  const systemHealth = supplyModel.systemScore;

  const weeklyLabels = supplyModel.timelineWeeks.map((w) => `W${w}`);
  const demandValues = supplyModel.weeklySeries.map((d) => d.demand);
  const productionValues = supplyModel.weeklySeries.map((d) => d.production);
  const inventoryValues = supplyModel.weeklySeries.map((d) => d.inventory);

  function renderStepIndicator() {
    const labels = ["Merch", "Sales", "Planning", "Supply", "Reveal"];
    return (
      <div className="grid gap-2 md:grid-cols-5">
        {labels.map((label, i) => {
          const active = step === i + 1;
          const done = step > i + 1;
          return (
            <div key={label} className={`rounded-2xl border p-3 ${active ? "border-orange-300 bg-orange-50" : done ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-slate-50"}`}>
              <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Step {i + 1}</div>
              <div className="mt-1 text-sm font-black text-slate-900">{label}</div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-6 bg-[#f5f5f4] p-6 text-slate-900">
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <h1 className="text-3xl font-black tracking-tight text-slate-900">Nike Flow Simulation</h1>
        <p className="mt-2 max-w-3xl text-sm leading-7 text-slate-600">
          Merch picks the assortment, Sales builds the sell-in sheet, Planning converts bookings into a demand plan, Supply Chain executes against capacity, and the reveal shows the system outcome.
        </p>
      </div>

      {renderStepIndicator()}

      {step === 1 && (
        <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-2 border-b border-slate-200 pb-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-3xl font-black">Merchandising</h2>
              <p className="mt-1 text-sm text-slate-500">20 SKUs are preselected. You can change the mix, but the page starts ready for testing.</p>
            </div>
            <div className="rounded-2xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200">
              <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Merch score</div>
              <div className="mt-1 text-2xl font-black text-slate-900">{merchRoleScore}</div>
            </div>
          </div>

          <div className="mt-4 rounded-2xl bg-slate-50 p-4 text-sm leading-7 text-slate-700 ring-1 ring-slate-200">
            <div className="font-bold text-slate-900">Market pulse</div>
            <div>Running is up, lifestyle is growing fast, and performance is under pressure.</div>
            <div>Green and neutral colorways are taking share; louder colors are mixed.</div>
            <div>Partners are asking for more of the items that feel safe and relevant now.</div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 text-xs font-semibold text-slate-600 md:grid-cols-4">
            <div className="rounded-2xl bg-emerald-50 px-3 py-2 ring-1 ring-emerald-100">Running +25%</div>
            <div className="rounded-2xl bg-blue-50 px-3 py-2 ring-1 ring-blue-100">Lifestyle +40%</div>
            <div className="rounded-2xl bg-amber-50 px-3 py-2 ring-1 ring-amber-100">Green up</div>
            <div className="rounded-2xl bg-rose-50 px-3 py-2 ring-1 ring-rose-100">Performance down</div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-5">
            {allSKUs.map((sku) => {
              const isSelected = selectedSKUs.includes(sku.id);
              return (
                <button
                  key={sku.id}
                  onClick={() => toggleSKU(sku.id)}
                  className={`rounded-3xl border p-3 text-left transition hover:-translate-y-0.5 ${isSelected ? "border-emerald-300 bg-emerald-50 shadow-sm" : "border-slate-200 bg-white"}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-4xl">{sku.emoji}</div>
                    <div className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] ${isSelected ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                      {isSelected ? "Chosen" : "Available"}
                    </div>
                  </div>
                  <div className="mt-4 text-sm font-extrabold text-slate-900">{sku.name}</div>
                  <div className="mt-1 text-xs text-slate-500">Trend {sku.trendScore} · Demand {sku.demandScore}</div>
                  <div className="mt-1 text-xs text-slate-500">Partner signal {sku.partnerInterest}</div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200">
            <div className="text-sm text-slate-700">
              Selected: <span className="font-bold text-slate-900">{selectedSKUs.length}/20</span>
            </div>
            <div className="text-sm text-slate-700">
              Trend capture score: <span className="font-bold text-slate-900">{merchScore}</span>
            </div>
          </div>

          <button
            disabled={selectedSKUs.length !== 20}
            onClick={() => {
              seedSalesSheet();
              setStep(2);
            }}
            className="mt-4 rounded-2xl bg-orange-600 px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Next: Sales
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5 rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="space-y-3 border-b border-slate-200 pb-5">
            <div className="inline-flex rounded-full bg-orange-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-orange-700">
              Partner commitment summary
            </div>
            <h2 className="text-3xl font-black tracking-tight text-slate-900">Sales Planning</h2>
            <p className="max-w-3xl text-sm leading-7 text-slate-600">
              Build the sell-in sheet. The metrics at the top update from the monthly volume mix by SKU.
            </p>
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <MetricsCard label="Committed OTB" value={currency(salesModel.committedOTB)} note="More Month 1 mix lifts the commitment premium." />
            <MetricsCard label="Revenue target gap" value={currency(salesModel.revenueGap)} note="What is still needed to hit the partner target." />
            <MetricsCard label="Front-load share" value={percent(salesModel.month1Share)} note="Higher month 1 share signals a more aggressive buy." />
            <MetricsCard label="Partner premium lift" value={currency(salesModel.partnerCallOffIndex * 120)} note="Hidden preference and early coverage raise willingness to commit." />
          </div>

          <div className="rounded-3xl bg-slate-50 p-4 ring-1 ring-slate-200">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-lg font-black text-slate-900">Monthly commitment chart</h3>
              <div className="text-xs text-slate-500">Month 1 is most valuable when it is heavily committed.</div>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {salesModel.monthTotals.map((m, i) => {
                const max = Math.max(...salesModel.monthTotals, 1);
                const barHeight = Math.max(24, (m / max) * 120);
                return (
                  <div key={i} className="flex flex-col items-center">
                    <div className="flex h-[140px] w-full items-end rounded-2xl bg-white p-3 ring-1 ring-slate-200">
                      <div className="w-full rounded-2xl bg-orange-500" style={{ height: `${barHeight}px` }} />
                    </div>
                    <div className="mt-2 text-sm font-bold text-slate-900">Month {i + 1}</div>
                    <div className="text-xs text-slate-500">{Math.round(m)} committed units</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            {salesModel.rowData.map(({ sku, entry, monthUnits, revenue, month1SharePct }) => {
              const existing = entry;
              const frontBias = month1SharePct > 50 ? "High partner pull" : month1SharePct > 35 ? "Mixed partner pull" : "Weak partner pull";
              const monthMix = existing.month1 + existing.month2 + existing.month3 || 1;
              const month1Pct = (existing.month1 / monthMix) * 100;

              return (
                <div key={sku.id} className="rounded-3xl border border-slate-200 p-4">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex items-center gap-4">
                      <div className="text-4xl">{sku.emoji}</div>
                      <div>
                        <div className="text-lg font-black text-slate-900">{sku.name}</div>
                        <div className="text-sm text-slate-500">{currency(sku.price)} · {frontBias}</div>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200">
                      <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Price-weighted commitment</div>
                      <div className="mt-1 text-xl font-black text-slate-900">{currency(revenue)}</div>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-4 lg:grid-cols-[220px_1fr]">
                    <div className="space-y-3 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
                      <div className="text-sm font-bold text-slate-900">Volume</div>
                      <input
                        type="number"
                        min={0}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        value={existing.volume || ""}
                        placeholder="Units"
                        onChange={(e) => updateSellIn(sku.id, "volume", Number(e.target.value))}
                      />
                      <div className="text-xs text-slate-500">Set the total units for the SKU.</div>
                    </div>

                    <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-bold text-slate-900">Commitment by month</div>
                          <div className="text-xs text-slate-500">Move the sliders to set the timing mix.</div>
                        </div>
                        <div className="rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700">Month 1 share {percent(month1Pct)}</div>
                      </div>

                      <div className="mt-4 grid gap-4 md:grid-cols-3">
                        {([
                          ["month1", "Month 1"],
                          ["month2", "Month 2"],
                          ["month3", "Month 3"],
                        ] as const).map(([field, label]) => {
                          const key = field as keyof SellIn;
                          const value = existing[key] || 0;
                          return (
                            <div key={field} className="space-y-2">
                              <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                                <span>{label}</span>
                                <span>{Math.round(value)}</span>
                              </div>
                              <input type="range" min={0} max={100} value={value} onChange={(e) => updateSellIn(sku.id, key, Number(e.target.value))} className="w-full" />
                            </div>
                          );
                        })}
                      </div>

                      <div className="mt-3 rounded-2xl bg-slate-50 p-3 text-xs text-slate-600 ring-1 ring-slate-200">
                        Monthly units: M1 {Math.round(monthUnits[0])} · M2 {Math.round(monthUnits[1])} · M3 {Math.round(monthUnits[2])}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end">
            <button onClick={() => setStep(3)} className="rounded-2xl bg-orange-600 px-5 py-3 text-sm font-bold text-white">
              Next: Planning
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-5 rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-3xl font-black">Planning</h2>
              <p className="mt-2 text-sm text-slate-600">Convert bookings into a demand plan. You are measured on alignment to bookings, not system efficiency.</p>
            </div>
            <MetricsCard label="Planning score" value={String(planningScore)} note="Accepting bookings as truth is the highest-scoring move." />
          </div>

          <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-bold text-slate-900">Demand plan from Sales</h3>
              <div className="text-xs text-slate-500">Bookings = truth</div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3">
              {salesModel.monthTotals.map((m, i) => {
                const max = Math.max(...salesModel.monthTotals, 1);
                const height = (m / max) * 120;
                return (
                  <div key={i} className="text-center">
                    <div className="flex h-[140px] items-end rounded-xl bg-white p-2 ring-1 ring-slate-200">
                      <div className="w-full rounded bg-blue-500" style={{ height }} />
                    </div>
                    <div className="mt-1 text-sm font-bold text-slate-900">Month {i + 1}</div>
                    <div className="text-xs text-slate-500">{Math.round(m)} units</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <button onClick={() => setPlanningChoice("accept")} className={`rounded-2xl border p-4 text-left ${planningChoice === "accept" ? "border-emerald-300 bg-emerald-50" : "border-slate-200 bg-white"}`}>
              <div className="text-sm font-black">Accept plan</div>
              <div className="mt-1 text-xs text-slate-500">Highest score. Keep bookings exactly as they are.</div>
            </button>
            <button onClick={() => setPlanningChoice("partial")} className={`rounded-2xl border p-4 text-left ${planningChoice === "partial" ? "border-emerald-300 bg-emerald-50" : "border-slate-200 bg-white"}`}>
              <div className="text-sm font-black">Partial adjust</div>
              <div className="mt-1 text-xs text-slate-500">Light smoothing to make the forecast feel cleaner.</div>
            </button>
            <button onClick={() => setPlanningChoice("smooth")} className={`rounded-2xl border p-4 text-left ${planningChoice === "smooth" ? "border-emerald-300 bg-emerald-50" : "border-slate-200 bg-white"}`}>
              <div className="text-sm font-black">Smooth demand</div>
              <div className="mt-1 text-xs text-slate-500">Best for flow, but bad for this role’s score.</div>
            </button>
          </div>

          <div className="flex justify-end">
            <button onClick={() => setStep(4)} className="rounded-2xl bg-orange-600 px-5 py-3 text-sm font-bold text-white">
              Next: Supply Chain
            </button>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-5 rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-3xl font-black">Supply Chain</h2>
              <p className="mt-2 text-sm text-slate-600">Build to the demand plan. Your KPI is OTIF, even if the plan creates inventory and capacity pressure.</p>
            </div>
            <MetricsCard label="Supply score" value={String(supplyRoleScore)} note="Protecting OTIF drives the role score, not total system efficiency." />
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <MetricsCard label="OTIF rate" value={percent(supplyModel.otifRate)} note="Share of demand fulfilled on time in full." />
            <MetricsCard label="Peak inventory" value={Math.round(supplyModel.peakInventory).toString()} note="Maximum inventory on hand during the season." />
            <MetricsCard label="Total capacity used" value={Math.round(supplyModel.capacityUsed).toString()} note="Total units produced over the build window." />
            <MetricsCard label="Capacity utilization" value={percent(supplyModel.capacityUtilization)} note="Network load relative to peak capacity." />
          </div>

          <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
            <MultiLineChart
              title="Weekly volume profile"
              subtitle="Blue = demand, orange = production, green = inventory. Dashed = peak capacity."
              labels={weeklyLabels}
              series={[
                { name: "Demand", values: demandValues, colorClass: "text-blue-600" },
                { name: "Production", values: productionValues, colorClass: "text-orange-500" },
                { name: "Inventory", values: inventoryValues, colorClass: "text-emerald-600" },
              ]}
              dashed={{ name: "Peak capacity", value: peakCapacity, colorClass: "border-slate-600" }}
            />

            <div className="space-y-4 rounded-3xl border border-slate-200 bg-slate-50 p-4 shadow-sm">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Controls</div>
                <div className="mt-2 text-lg font-black text-slate-900">Supply settings</div>
              </div>

              <div className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                <div className="flex items-center justify-between text-sm font-bold text-slate-700">
                  <span>Peak capacity</span>
                  <span>{peakCapacity}</span>
                </div>
                <input type="range" min={supplyCapacityMin} max={supplyCapacityMax} value={peakCapacity} onChange={(e) => setPeakCapacity(Number(e.target.value))} className="w-full" />
                <div className="text-xs text-slate-500">Moves the dashed line up or down.</div>
              </div>

              <div className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                <div className="flex items-center justify-between text-sm font-bold text-slate-700">
                  <span>Phasing earlier</span>
                  <span>{productionShift} weeks</span>
                </div>
                <input type="range" min={0} max={6} value={productionShift} onChange={(e) => setProductionShift(Number(e.target.value))} className="w-full" />
                <div className="text-xs text-slate-500">Pull production earlier to protect OTIF and shift inventory forward.</div>
              </div>

              <div className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                <div className="text-sm font-bold text-slate-700">Partner call-off profile</div>
                <div className="flex gap-2">
                  {([
                    ["front", "Front-loaded"],
                    ["balanced", "Balanced"],
                    ["back", "Back-loaded"],
                  ] as Array<[CallOffMode, string]>).map(([mode, label]) => (
                    <button
                      key={mode}
                      onClick={() => setCallOffMode(mode)}
                      className={`rounded-xl px-3 py-2 text-xs font-bold ${callOffMode === mode ? "bg-orange-600 text-white" : "bg-slate-100 text-slate-700"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="text-xs text-slate-500">Simulates how quickly the partner actually takes committed volume once the season begins.</div>
              </div>

              <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Demand realism</div>
                <div className="mt-2 text-2xl font-black text-slate-900">{percent(salesModel.partnerCallOffIndex)}</div>
                <div className="mt-1 text-xs leading-5 text-slate-500">Derived from Month 1 commitment and hidden partner preference.</div>
              </div>
            </div>
          </div>

          <div className="rounded-3xl bg-slate-50 p-4 ring-1 ring-slate-200">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-lg font-black text-slate-900">Inventory on hand by week</h3>
              <div className="text-xs text-slate-500">If supply starts earlier than demand, inventory builds before the season.</div>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-4">
              {supplyModel.weeklySeries.slice(0, 4).map((point) => {
                const maxInv = Math.max(1, supplyModel.peakInventory);
                const bar = Math.max(8, (point.inventory / maxInv) * 120);
                return (
                  <div key={point.week} className="text-center">
                    <div className="flex h-[140px] items-end rounded-2xl bg-white p-2 ring-1 ring-slate-200">
                      <div className="w-full rounded-2xl bg-emerald-500" style={{ height: `${bar}px` }} />
                    </div>
                    <div className="mt-1 text-sm font-bold text-slate-900">{point.week}</div>
                    <div className="text-xs text-slate-500">{Math.round(point.inventory)} on hand</div>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 text-xs text-slate-500">Use the reveal page for the full seasonal inventory profile.</div>
          </div>

          <div className="rounded-2xl bg-orange-50 p-4 ring-1 ring-orange-200">
            <h3 className="font-bold text-orange-900">Supply chain readout</h3>
            <p className="mt-2 text-sm leading-7 text-orange-900">
              Peak capacity changes the ceiling. Production phasing moves build earlier. The call-off mode changes when the partner actually takes the product.
            </p>
            <p className="mt-2 text-sm leading-7 text-orange-900">
              That combination drives OTIF, inventory on hand, and the size of the final reveal.
            </p>
          </div>

          <div className="flex items-center justify-between gap-3">
            <button onClick={() => setStep(3)} className="rounded-2xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700">
              Back: Planning
            </button>
            <button onClick={() => setStep(5)} className="rounded-2xl bg-orange-600 px-5 py-3 text-sm font-bold text-white">
              Reveal results
            </button>
          </div>
        </div>
      )}

      {step === 5 && (
        <div className="space-y-5 rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="inline-flex rounded-full bg-orange-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-orange-700">
                Final reveal
              </div>
              <h2 className="mt-2 text-3xl font-black">What happened to the system?</h2>
              <p className="mt-2 max-w-3xl text-sm leading-7 text-slate-600">
                Every role scored well on its own incentives. The system score shows whether that collective behavior created a smooth flow or a front-loaded mess.
              </p>
            </div>
            <MetricsCard label="System score" value={String(systemHealth)} note="High role scores can still produce a weak system outcome." />
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <MetricsCard label="Merch score" value={String(merchRoleScore)} note="Trend capture and line breadth." />
            <MetricsCard label="Sales score" value={String(salesRoleScore)} note="Booking dollars and partner pull." />
            <MetricsCard label="Planning score" value={String(planningScore)} note="Alignment to bookings." />
            <MetricsCard label="Supply score" value={String(supplyRoleScore)} note="OTIF protection under capacity pressure." />
          </div>

          <div className="grid gap-3 md:grid-cols-5">
            <MetricsCard label="OTIF rate" value={percent(supplyModel.otifRate)} note="Demand fulfilled on time in full." />
            <MetricsCard label="Peak inventory" value={Math.round(supplyModel.peakInventory).toString()} note="Highest inventory on hand." />
            <MetricsCard label="Total capacity used" value={Math.round(supplyModel.capacityUsed).toString()} note="Total units produced over the build window." />
            <MetricsCard label="Capacity utilization" value={percent(supplyModel.capacityUtilization)} note="Network load relative to peak capacity." />
            <MetricsCard label="Stockout weeks" value={String(supplyModel.stockoutWeeks)} note="Weeks where demand exceeded supply." />
          </div>

          <MultiLineChart
            title="Seasonal volume and inventory"
            subtitle="Demand, production, and inventory on hand by week."
            labels={weeklyLabels}
            series={[
              { name: "Demand", values: demandValues, colorClass: "text-blue-600" },
              { name: "Production", values: productionValues, colorClass: "text-orange-500" },
              { name: "Inventory", values: inventoryValues, colorClass: "text-emerald-600" },
            ]}
            dashed={{ name: "Peak capacity", value: peakCapacity, colorClass: "border-slate-600" }}
          />

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-3xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <h3 className="text-lg font-black text-slate-900">Role summary</h3>
              <div className="mt-4 space-y-3">
                <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                  <div className="text-sm font-bold text-slate-900">Merch</div>
                  <div className="text-sm text-slate-600">Selected {selectedSKUs.length} SKUs and leaned into the trend signal.</div>
                </div>
                <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                  <div className="text-sm font-bold text-slate-900">Sales</div>
                  <div className="text-sm text-slate-600">Built a sell-in plan with a visible Month 1 commitment signal.</div>
                </div>
                <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                  <div className="text-sm font-bold text-slate-900">Planning</div>
                  <div className="text-sm text-slate-600">Treated bookings as the demand truth and locked the plan.</div>
                </div>
                <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                  <div className="text-sm font-bold text-slate-900">Supply Chain</div>
                  <div className="text-sm text-slate-600">Phased production against demand under the capacity ceiling.</div>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-orange-200 bg-orange-50 p-5">
              <h3 className="text-lg font-black text-orange-900">Workshop takeaway</h3>
              <p className="mt-3 text-sm leading-7 text-orange-900">
                This is the moment to point out that every team did what their incentive system asked them to do — and the aggregate outcome can still be weaker than the individual role scores suggest.
              </p>
              <div className="mt-4 rounded-2xl bg-white p-4 ring-1 ring-orange-100">
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">One-line debrief</div>
                <div className="mt-2 text-base font-black text-slate-900">Perfect local optimization created a weak global result.</div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <button onClick={() => setStep(4)} className="rounded-2xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700">
              Back: Supply Chain
            </button>
            <button
              onClick={() => {
                setStep(1);
                setSelectedSKUs(initialSelectedSkuIds);
                setSellIn([]);
                setPlanningChoice("accept");
                setPeakCapacity(initialCapacity);
                setProductionShift(1);
                setCallOffMode("balanced");
              }}
              className="rounded-2xl bg-orange-600 px-5 py-3 text-sm font-bold text-white"
            >
              Reset simulation
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
