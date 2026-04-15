import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  Bar,
  Line,
  Area,
  ReferenceLine,
} from 'recharts';

type SKU = {
  id: string;
  name: string;
  segment: string;
  trend: number;
  demand: number;
  wholesalePrice: number;
  heroColor: string;
  emoji: string;
  defaultLaunchWeek: number;
};

type PlacementMap = Record<string, number>;
type SalesEdit = { volume: number; month1: number; month2: number; month3: number };
type SalesEditMap = Record<string, Partial<SalesEdit>>;

const WEEK_COUNT = 13;
const NA_WEEK = 0;
const WEEKS = Array.from({ length: WEEK_COUNT }, (_, i) => i + 1);
const MONTH_BUCKETS = [
  { id: 1, label: 'M1', weeks: [1, 2, 3, 4] },
  { id: 2, label: 'M2', weeks: [5, 6, 7, 8] },
  { id: 3, label: 'M3', weeks: [9, 10, 11, 12, 13] },
] as const;
const INITIAL_LAUNCH_WEEKS = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 8, 8, 9, 9, 10, 11, 12];

const SKU_LIBRARY: SKU[] = [
  ['Runner 01', 'Running', 92, 78, 96, 'Volt', '\u{1F45F}'],
  ['Runner 02', 'Running', 81, 70, 92, 'Crimson', '\u{1F45F}'],
  ['Runner 03', 'Running', 74, 64, 88, 'Blue', '\u{1F45F}'],
  ['Runner 04', 'Running', 69, 58, 90, 'White', '\u{1F45F}'],
  ['Court 01', 'Tennis', 76, 55, 82, 'Navy', '\u{1F3BE}'],
  ['Court 02', 'Tennis', 71, 49, 79, 'Black', '\u{1F3BE}'],
  ['Court 03', 'Tennis', 63, 47, 76, 'Green', '\u{1F3BE}'],
  ['Court 04', 'Tennis', 58, 43, 74, 'Grey', '\u{1F3BE}'],
  ['Street 01', 'Lifestyle', 88, 74, 85, 'Sail', '\u2728'],
  ['Street 02', 'Lifestyle', 84, 68, 83, 'Red', '\u2728'],
  ['Street 03', 'Lifestyle', 77, 61, 80, 'Tan', '\u2728'],
  ['Street 04', 'Lifestyle', 70, 57, 78, 'Pink', '\u2728'],
  ['Hoops 01', 'Basketball', 90, 72, 98, 'Purple', '\u{1F3C0}'],
  ['Hoops 02', 'Basketball', 79, 66, 94, 'Orange', '\u{1F3C0}'],
  ['Hoops 03', 'Basketball', 73, 59, 89, 'Teal', '\u{1F3C0}'],
  ['Train 01', 'Training', 67, 54, 75, 'White', '\u{1F3CB}'],
  ['Train 02', 'Training', 61, 48, 73, 'Black', '\u{1F3CB}'],
  ['Golf 01', 'Golf', 57, 41, 84, 'Mint', '\u26F3'],
  ['Kids 01', 'Kids', 72, 52, 62, 'Cyan', '\u{1F308}'],
  ['Kids 02', 'Kids', 65, 46, 60, 'Lime', '\u{1F308}'],
  ['Trail 01', 'Trail', 64, 45, 91, 'Brown', '\u{1F97E}'],
  ['Trail 02', 'Trail', 59, 42, 87, 'Stone', '\u{1F97E}'],
  ['Soccer 01', 'Soccer', 83, 63, 93, 'Yellow', '\u26BD'],
  ['Soccer 02', 'Soccer', 75, 57, 89, 'Royal', '\u26BD'],
  ['Recovery 01', 'Recovery', 52, 38, 58, 'Sand', '\u2601'],
].map(([name, segment, trend, demand, wholesalePrice, heroColor, emoji], index) => ({
  id: `SKU-${index + 1}`,
  name: String(name),
  segment: String(segment),
  trend: Number(trend),
  demand: Number(demand),
  wholesalePrice: Number(wholesalePrice),
  heroColor: String(heroColor),
  emoji: String(emoji),
  defaultLaunchWeek: INITIAL_LAUNCH_WEEKS[index] ?? 0,
}));

const MARKET_PULSE = [
  'Running is up, lifestyle is growing fast, and performance is under pressure.',
  'Green, neutral, and black colorways are taking share while louder colors are mixed.',
  'Partners want safe winners early, but still need a few fresh launches to tell a story.',
];

const PARTNER_COMMENTS = [
  'Give us dependable early inventory on the safe colorways.',
  'We want freshness, but do not overbuild fringe styles too early.',
  'Entry price and clean color stories matter more than breadth for breadths sake.',
];

function clamp(value: number, min = 0, max = 100) { return Math.max(min, Math.min(max, value)); }
function sum(values: number[]) { return values.reduce((total, value) => total + value, 0); }
function usd(value: number) { return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value); }
function wholeNumber(value: number) { return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value); }
function pct(value: number) { return `${Math.round(value)}%`; }
function normalizeSeriesTotal(series: number[], targetTotal: number) { const currentTotal = sum(series); if (currentTotal <= 0 || targetTotal <= 0) return [...series]; return series.map((value) => (value / currentTotal) * targetTotal); }
function normalizeShares(a: number, b: number, c: number) { const total = a + b + c; if (total <= 0) return [1/3, 1/3, 1/3] as const; return [a/total, b/total, c/total] as const; }

function defaultWeeklyUnits(sku: SKU, week: number, launchWeek: number) {
  if (launchWeek === NA_WEEK || week < launchWeek) return 0;
  const weeksFromLaunch = week - launchWeek;
  const launchWave = [1.45, 1.2, 1.05, 0.95, 0.86, 0.77, 0.69, 0.62, 0.56, 0.5, 0.45, 0.39, 0.34];
  const wave = launchWave[weeksFromLaunch] ?? 0.28;
  const base = 6 + sku.demand * 0.32;
  const trendLift = 1 + (sku.trend - 50) / 220;
  return Math.max(0, Math.round(base * wave * trendLift));
}

function historicalWeeklyUnits(sku: SKU, week: number, launchWeek: number) {
  if (launchWeek === NA_WEEK || week < launchWeek) return 0;
  const weeksFromLaunch = week - launchWeek;
  const demandWave = [0.72, 0.95, 1.02, 1.04, 0.96, 0.88, 0.78, 0.67, 0.57, 0.49, 0.41, 0.34, 0.28];
  const wave = demandWave[weeksFromLaunch] ?? 0.22;
  const base = 5 + sku.demand * 0.26;
  const trendLift = 1 + (sku.trend - 50) / 260;
  return Math.max(0, Math.round(base * wave * trendLift));
}

function buildDefaultSalesEdit(sku: SKU, launchWeek: number): SalesEdit {
  const baselineVolume = Math.round(sum(WEEKS.map((week) => defaultWeeklyUnits(sku, week, launchWeek))));
  if (launchWeek <= 2) return { volume: Math.max(60, baselineVolume), month1: 52, month2: 30, month3: 18 };
  if (launchWeek <= 5) return { volume: Math.max(60, baselineVolume), month1: 34, month2: 42, month3: 24 };
  if (launchWeek <= 8) return { volume: Math.max(60, baselineVolume), month1: 18, month2: 38, month3: 44 };
  return { volume: Math.max(60, baselineVolume), month1: 8, month2: 28, month3: 64 };
}

function distributeMonthUnitsToWeeks(monthUnits: number[], launchWeek: number) {
  const weekly = Array.from({ length: WEEK_COUNT }, () => 0);
  monthUnits.forEach((units, monthIndex) => {
    const bucket = MONTH_BUCKETS[monthIndex];
    const eligibleWeeks = bucket.weeks.filter((week) => week >= launchWeek);
    if (eligibleWeeks.length === 0) { weekly[Math.max(0, launchWeek - 1)] += units; return; }
    const weights = eligibleWeeks.map((_, index) => Math.max(0.45, 1.25 - index * 0.18));
    const totalWeight = sum(weights) || 1;
    eligibleWeeks.forEach((week, index) => { weekly[week - 1] += (units * weights[index]) / totalWeight; });
  });
  return weekly;
}

function smoothSeries(series: number[], strength: number) {
  if (strength <= 0) return [...series];
  let current = [...series];
  const passes = Math.max(1, Math.round(strength / 20));
  for (let pass = 0; pass < passes; pass += 1) {
    current = current.map((value, index) => {
      const prev = current[index - 1] ?? value;
      const next = current[index + 1] ?? value;
      return (prev + value * 2 + next) / 4;
    });
  }
  const blend = strength / 100;
  return series.map((value, index) => value * (1 - blend) + current[index] * blend);
}

function blendToHistorical(series: number[], historical: number[], strength: number) {
  if (strength <= 0) return [...series];
  const blend = strength / 100;
  return series.map((value, index) => value * (1 - blend) + historical[index] * blend);
}

function buildTrueDemandSeries(bookedUnits: number[], historicalDemand: number[]) {
  const lagWeights = [0.12, 0.28, 0.26, 0.2, 0.14];
  const laggedCallOff = Array.from({ length: WEEK_COUNT }, () => 0);
  bookedUnits.forEach((units, startIndex) => {
    const validWeights = lagWeights.filter((_, offset) => startIndex + offset < WEEK_COUNT);
    const totalWeight = sum(validWeights) || 1;
    validWeights.forEach((weight, offset) => { laggedCallOff[startIndex + offset] += (units * weight) / totalWeight; });
  });
  const blended = laggedCallOff.map((value, index) => value * 0.6 + historicalDemand[index] * 0.4);
  return normalizeSeriesTotal(blended, Math.max(sum(laggedCallOff), sum(historicalDemand)) || 1);
}

function buildSupplyModel(demandPlan: number[], trueDemand: number[], capacity: number, buildShiftWeeks: number) {
  const prebuildLabels = Array.from({ length: buildShiftWeeks }, (_, index) => `B-${buildShiftWeeks - index}`);
  const seasonLabels = WEEKS.map((week) => `W${week}`);
  const labels = [...prebuildLabels, ...seasonLabels];
  const prebuildCount = buildShiftWeeks;
  const targetProduction = Array.from({ length: labels.length }, () => 0);
  const plannedDemandOnTimeline = Array.from({ length: labels.length }, () => 0);
  const trueDemandOnTimeline = Array.from({ length: labels.length }, () => 0);
  demandPlan.forEach((units, index) => {
    const timelineIndex = prebuildCount + index;
    plannedDemandOnTimeline[timelineIndex] = units;
    const desiredProductionIndex = Math.max(0, timelineIndex - buildShiftWeeks);
    targetProduction[desiredProductionIndex] += units;
  });
  trueDemand.forEach((units, index) => { trueDemandOnTimeline[prebuildCount + index] = units; });
  const production: number[] = [];
  let overflow = 0;
  targetProduction.forEach((target) => { const load = target + overflow; const produced = Math.min(capacity, load); overflow = Math.max(0, load - produced); production.push(produced); });
  let inventory = 0; let peakInventory = 0; let servedTotal = 0; let demandTotal = 0; let stockoutWeeks = 0;
  const inventorySeries = production.map((produced, index) => {
    inventory += produced;
    const demand = trueDemandOnTimeline[index];
    demandTotal += demand;
    const served = Math.min(inventory, demand);
    if (served + 0.01 < demand && demand > 0) stockoutWeeks += 1;
    inventory -= served;
    servedTotal += served;
    peakInventory = Math.max(peakInventory, inventory);
    return inventory;
  });
  const totalCapacityUsed = sum(production);
  const totalCapacityAvailable = capacity * labels.length;
  const otif = demandTotal > 0 ? (servedTotal / demandTotal) * 100 : 100;
  const capacityUtilization = totalCapacityAvailable > 0 ? (totalCapacityUsed / totalCapacityAvailable) * 100 : 0;
  const prebuildUnits = sum(production.slice(0, prebuildCount));
  return { otif, peakInventory, stockoutWeeks, totalCapacityUsed, capacityUtilization, prebuildUnits, chartData: labels.map((label, index) => ({ label, plannedDemand: plannedDemandOnTimeline[index], trueDemand: trueDemandOnTimeline[index], production: production[index], inventory: inventorySeries[index], capacity })) };
}

function Card({ id, title, subtitle, children }: { id?: string; title: string; subtitle?: string; children: ReactNode }) {
  return <section id={id} className="scroll-mt-24 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-4"><div className="text-lg font-black text-slate-900">{title}</div>{subtitle ? <div className="mt-1 text-sm text-slate-600">{subtitle}</div> : null}</div>{children}</section>;
}
function Metric({ label, value, note }: { label: string; value: string; note: string }) { return <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200"><div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">{label}</div><div className="mt-2 text-2xl font-black text-slate-900">{value}</div><div className="mt-1 text-xs leading-5 text-slate-500">{note}</div></div>; }
function TrendPill({ label, tone }: { label: string; tone: 'emerald' | 'blue' | 'amber' | 'rose' }) { const toneClasses = { emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-100', blue: 'bg-blue-50 text-blue-700 ring-blue-100', amber: 'bg-amber-50 text-amber-700 ring-amber-100', rose: 'bg-rose-50 text-rose-700 ring-rose-100' }[tone]; return <div className={`rounded-2xl px-3 py-2 text-xs font-semibold ring-1 ${toneClasses}`}>{label}</div>; }
function Slider({ label, value, min, max, step, hint, setValue }: { label: string; value: number; min: number; max: number; step?: number; hint: string; setValue: (value: number) => void; }) { return <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="flex items-center justify-between gap-3 text-sm font-semibold text-slate-700"><span>{label}</span><span>{wholeNumber(value)}</span></div><input className="mt-3 w-full" type="range" min={min} max={max} step={step ?? 1} value={value} onChange={(e) => setValue(Number(e.target.value))} /><div className="mt-2 text-xs leading-5 text-slate-500">{hint}</div></div>; }
function BoardColumn({ label, count, active, onDrop, children }: { label: string; count: number; active?: boolean; onDrop?: () => void; children: ReactNode; }) { return <div onDragOver={(e) => e.preventDefault()} onDrop={onDrop} className={`min-h-[340px] rounded-2xl border p-2 transition ${active ? 'border-orange-300 bg-orange-50' : 'border-slate-200 bg-slate-50'}`}><div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.16em] text-slate-600"><span>{label}</span><span>{count}</span></div><div className="mt-2 space-y-2">{children}</div></div>; }
function SKUChip({ sku, placementLabel, isNA, onDragStart, onDragEnd, onSendToNA, onMoveToDefault }: { sku: SKU; placementLabel: string; isNA: boolean; onDragStart: () => void; onDragEnd: () => void; onSendToNA: () => void; onMoveToDefault: () => void; }) {
  return <div draggable onDragStart={onDragStart} onDragEnd={onDragEnd} onClick={isNA ? onMoveToDefault : undefined} className={`rounded-2xl border border-slate-200 bg-white p-3 shadow-sm ${isNA ? 'cursor-pointer' : 'cursor-move'}`}><div className="flex h-20 w-full flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50"><div className="text-3xl">{sku.emoji}</div><div className="mt-1 text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400">IMG</div></div><div className="mt-3"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><div className="truncate text-xs font-bold text-slate-900">{sku.name}</div><div className="text-[10px] uppercase tracking-[0.16em] text-slate-500">{sku.segment}</div></div>{!isNA ? <button type="button" onClick={(e) => { e.stopPropagation(); onSendToNA(); }} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">NA</button> : null}</div><div className="mt-2 text-[11px] text-slate-600">Trend {sku.trend} · Demand {sku.demand}</div><div className="mt-1 flex items-center justify-between text-[10px] text-slate-500"><span>{placementLabel}</span><span>{sku.heroColor}</span></div></div></div>;
}

function PlanningInteractiveChart({ data, onChange }: { data: { week: string; raw: number; historical: number; plan: number }[]; onChange: (weekIndex: number, value: number) => void; }) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingIndexRef = useRef<number | null>(null);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const width = 1200; const height = 340; const paddingX = 56; const paddingY = 28; const plotWidth = width - paddingX * 2; const plotHeight = height - paddingY * 2;
  const pointMax = Math.max(10, ...data.map((point) => Math.max(point.raw, point.historical, point.plan)));
  const maxValue = pointMax * 1.25;
  const valueToY = (value: number) => height - paddingY - (value / maxValue) * plotHeight;
  const yToValue = (y: number) => { const clampedY = Math.max(paddingY, Math.min(height - paddingY, y)); return ((height - paddingY - clampedY) / plotHeight) * maxValue; };
  const clientToSvgPoint = (clientX: number, clientY: number) => { const svg = svgRef.current; if (!svg) return null; const rect = svg.getBoundingClientRect(); if (!rect.width || !rect.height) return null; return { x: ((clientX - rect.left) / rect.width) * width, y: ((clientY - rect.top) / rect.height) * height }; };
  const weekIndexFromClientX = (clientX: number) => { const point = clientToSvgPoint(clientX, 0); if (!point) return null; const fraction = (point.x - paddingX) / plotWidth; const index = Math.round(fraction * (data.length - 1)); return index < 0 || index >= data.length ? null : index; };
  const updateFromPointer = (clientX: number, clientY: number) => { const point = clientToSvgPoint(clientX, clientY); if (!point) return; const index = weekIndexFromClientX(clientX); if (index === null) return; onChange(index, Math.max(0, Math.round(yToValue(point.y)))); };
  useEffect(() => { const onMove = (event: PointerEvent) => { if (draggingIndexRef.current === null) return; updateFromPointer(event.clientX, event.clientY); }; const onUp = () => { draggingIndexRef.current = null; setDraggingIndex(null); window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); }; if (draggingIndex !== null) { window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); } return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); }; }, [draggingIndex]);
  const bookingsPath = data.map((point, index) => { const x = paddingX + (plotWidth * index) / Math.max(1, data.length - 1); const y = valueToY(point.raw); return `${index === 0 ? 'M' : 'L'} ${x} ${y}`; }).join(' ');
  const historicalPath = data.map((point, index) => { const x = paddingX + (plotWidth * index) / Math.max(1, data.length - 1); const y = valueToY(point.historical); return `${index === 0 ? 'M' : 'L'} ${x} ${y}`; }).join(' ');
  const plannedPath = data.map((point, index) => { const x = paddingX + (plotWidth * index) / Math.max(1, data.length - 1); const y = valueToY(point.plan); return `${index === 0 ? 'M' : 'L'} ${x} ${y}`; }).join(' ');
  return <div ref={wrapperRef} className="rounded-2xl border border-slate-200 bg-white p-3 ring-1 ring-slate-200"><div className="mb-2 flex flex-wrap items-center justify-between gap-3"><div><div className="text-sm font-bold text-slate-900">Interactive weekly plan</div><div className="text-xs text-slate-500">Drag the orange dots up or down to set the planned demand level for each week.</div></div></div><div className="overflow-x-auto"><svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} className="min-w-[1200px] w-full select-none">{Array.from({ length: 5 }).map((_, i) => { const y = paddingY + (plotHeight * i) / 4; return <line key={i} x1={paddingX} x2={width - paddingX} y1={y} y2={y} stroke="#e2e8f0" strokeDasharray="4 4" />; })}<path d={bookingsPath} fill="none" stroke="#94a3b8" strokeWidth="2.5" /><path d={historicalPath} fill="none" stroke="#3b82f6" strokeDasharray="6 4" strokeWidth="2.5" /><path d={plannedPath} fill="none" stroke="#ea580c" strokeWidth="3" />{data.map((point, index) => { const x = paddingX + (plotWidth * index) / Math.max(1, data.length - 1); const barHeight = (point.raw / maxValue) * plotHeight; return <g key={point.week}><rect x={x - 8} y={height - paddingY - barHeight} width="16" height={barHeight} rx="6" fill="#cbd5e1" opacity="0.75" /><circle cx={x} cy={valueToY(point.plan)} r="8" fill="#ea580c" stroke="#fff" strokeWidth="2" style={{ cursor: 'grab' }} onPointerDown={(event) => { event.preventDefault(); draggingIndexRef.current = index; setDraggingIndex(index); updateFromPointer(event.clientX, event.clientY); }} /><text x={x} y={height - 8} textAnchor="middle" fontSize="10" fill="#64748b">{point.week}</text></g>; })}</svg></div></div>;
}

export default function NikeRound2IntegratedLab() {
  const initialPlacements = useMemo(() => Object.fromEntries(SKU_LIBRARY.map((sku) => [sku.id, sku.defaultLaunchWeek])) as PlacementMap, []);
  const [placements, setPlacements] = useState<PlacementMap>(initialPlacements);
  const [draggingSku, setDraggingSku] = useState<string | null>(null);
  const [salesEdits, setSalesEdits] = useState<SalesEditMap>({});
  const [planSeries, setPlanSeries] = useState<number[]>(Array.from({ length: WEEK_COUNT }, () => 0));
  const [peakCapacity, setPeakCapacity] = useState(290);
  const [buildShiftWeeks, setBuildShiftWeeks] = useState(12);

  const setPlacement = (skuId: string, week: number) => setPlacements((prev) => ({ ...prev, [skuId]: week }));
  const moveToNA = (skuId: string) => setPlacement(skuId, NA_WEEK);
  const moveToDefault = (skuId: string) => { const sku = SKU_LIBRARY.find((item) => item.id === skuId); if (sku) setPlacement(skuId, sku.defaultLaunchWeek); };
  const setSalesField = (skuId: string, field: keyof SalesEdit, value: number) => setSalesEdits((prev) => ({ ...prev, [skuId]: { ...(prev[skuId] ?? {}), [field]: Math.max(0, Number.isFinite(value) ? value : 0) } }));
  const clearSalesOverrides = (skuId: string) => setSalesEdits((prev) => { const next = { ...prev }; delete next[skuId]; return next; });
  const setPlanWeek = (index: number, value: number) => setPlanSeries((prev) => prev.map((existing, currentIndex) => currentIndex === index ? value : existing));

  const selectedSKUs = useMemo(() => SKU_LIBRARY.filter((sku) => (placements[sku.id] ?? NA_WEEK) !== NA_WEEK), [placements]);
  const naSKUs = useMemo(() => SKU_LIBRARY.filter((sku) => (placements[sku.id] ?? NA_WEEK) === NA_WEEK), [placements]);
  const merchMetrics = useMemo(() => { const launchWeeks = selectedSKUs.map((sku) => placements[sku.id] ?? sku.defaultLaunchWeek); const avgLaunchWeek = launchWeeks.length ? launchWeeks.reduce((a, b) => a + b, 0) / launchWeeks.length : 0; const earlyShare = launchWeeks.length ? launchWeeks.filter((w) => w <= 4).length / launchWeeks.length : 0; return { avgLaunchWeek, earlyShare, inPlay: selectedSKUs.length, notInPlay: naSKUs.length }; }, [selectedSKUs, naSKUs.length, placements]);
  const segmentDemandInputs = useMemo(() => { const grouped = new Map<string, number>(); selectedSKUs.forEach((sku) => { const launchWeek = placements[sku.id] ?? sku.defaultLaunchWeek; const totalForecast = sum(WEEKS.map((week) => historicalWeeklyUnits(sku, week, launchWeek))); grouped.set(sku.segment, (grouped.get(sku.segment) ?? 0) + totalForecast); }); return Array.from(grouped.entries()).map(([segment, units]) => ({ segment, units })).sort((a, b) => b.units - a.units).slice(0, 4); }, [selectedSKUs, placements]);
  const salesRows = useMemo(() => selectedSKUs.map((sku) => { const launchWeek = placements[sku.id] ?? sku.defaultLaunchWeek; const defaults = buildDefaultSalesEdit(sku, launchWeek); const edit = { ...defaults, ...(salesEdits[sku.id] ?? {}) } as SalesEdit; const [share1, share2, share3] = normalizeShares(edit.month1, edit.month2, edit.month3); const monthUnits = [share1 * edit.volume, share2 * edit.volume, share3 * edit.volume]; const weeklyUnits = distributeMonthUnitsToWeeks(monthUnits, launchWeek); const monthlyDollars = monthUnits.map((units) => units * sku.wholesalePrice); return { sku, launchWeek, edit, shares: [share1, share2, share3] as const, monthUnits, monthlyDollars, weeklyUnits }; }), [selectedSKUs, placements, salesEdits]);
  const salesTotals = useMemo(() => { const monthlyUnits = MONTH_BUCKETS.map((_, index) => salesRows.reduce((total, row) => total + row.monthUnits[index], 0)); const monthlyDollars = MONTH_BUCKETS.map((_, index) => salesRows.reduce((total, row) => total + row.monthlyDollars[index], 0)); const weeklyUnits = WEEKS.map((_, index) => salesRows.reduce((total, row) => total + row.weeklyUnits[index], 0)); const totalUnits = sum(monthlyUnits); const totalDollars = sum(monthlyDollars); return { monthlyUnits, monthlyDollars, weeklyUnits, totalUnits, totalDollars, monthOneShare: totalUnits > 0 ? (monthlyUnits[0] / totalUnits) * 100 : 0, averagePrice: totalUnits > 0 ? totalDollars / totalUnits : 0 }; }, [salesRows]);
  const historicalDemand = useMemo(() => { const weeklyHistorical = Array.from({ length: WEEK_COUNT }, () => 0); selectedSKUs.forEach((sku) => { const launchWeek = placements[sku.id] ?? sku.defaultLaunchWeek; WEEKS.forEach((week, index) => { weeklyHistorical[index] += historicalWeeklyUnits(sku, week, launchWeek); }); }); return weeklyHistorical; }, [selectedSKUs, placements]);
  const recommendedPlan = useMemo(() => normalizeSeriesTotal(blendToHistorical(smoothSeries(salesTotals.weeklyUnits, 22), historicalDemand, 20), salesTotals.totalUnits), [salesTotals.weeklyUnits, salesTotals.totalUnits, historicalDemand]);
  useEffect(() => { if (planSeries.every((value) => value === 0) && recommendedPlan.length === WEEK_COUNT) setPlanSeries(recommendedPlan.map((value) => Math.round(value))); }, [planSeries, recommendedPlan]);
  const trueDemand = useMemo(() => buildTrueDemandSeries(salesTotals.weeklyUnits, historicalDemand), [salesTotals.weeklyUnits, historicalDemand]);
  const planningChartData = useMemo(() => WEEKS.map((week, index) => ({ week: `W${week}`, raw: salesTotals.weeklyUnits[index], historical: historicalDemand[index], plan: planSeries[index] ?? 0 })), [salesTotals.weeklyUnits, historicalDemand, planSeries]);
  const planningMetrics = useMemo(() => { const rawPeak = Math.max(...salesTotals.weeklyUnits, 0); const planPeak = Math.max(...planSeries, 0); const peakReduction = rawPeak > 0 ? (1 - planPeak / rawPeak) * 100 : 0; const rawGap = salesTotals.weeklyUnits.reduce((total, value, index) => total + Math.abs(value - historicalDemand[index]), 0) / Math.max(1, WEEK_COUNT); const planGap = planSeries.reduce((total, value, index) => total + Math.abs(value - historicalDemand[index]), 0) / Math.max(1, WEEK_COUNT); return { rawPeak, planPeak, peakReduction, rawGap, planGap }; }, [salesTotals.weeklyUnits, planSeries, historicalDemand]);
  const supplyModel = useMemo(() => buildSupplyModel(planSeries, trueDemand, peakCapacity, buildShiftWeeks), [planSeries, trueDemand, peakCapacity, buildShiftWeeks]);

  return <div className="min-h-screen bg-slate-100 p-6 text-slate-900"><div className="mx-auto max-w-[1600px] space-y-6"><section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"><div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between"><div><div className="inline-flex rounded-full bg-orange-100 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-orange-700">Round 2 only</div><h1 className="mt-3 text-3xl font-black tracking-tight text-slate-900">Integrated planning lab</h1><p className="mt-2 max-w-4xl text-sm leading-7 text-slate-600">Same familiar building blocks as Round 1, but now the team can work merch, sales, planning, and supply chain in one live page.</p></div><div className="grid gap-3 sm:grid-cols-2 xl:w-[760px] xl:grid-cols-4"><Metric label="SKUs in play" value={String(merchMetrics.inPlay)} note="Twenty pre-selected to speed up testing." /><Metric label="Booking $" value={usd(salesTotals.totalDollars)} note="Computed from monthly sell-in by SKU." /><Metric label="Planned peak" value={wholeNumber(planningMetrics.planPeak)} note="Peak week after manual planning edits." /><Metric label="OTIF" value={pct(supplyModel.otif)} note="Scored against simulated true demand, not the planning curve." /></div></div></section><div className="flex flex-wrap gap-2">{[['Merch','merch'],['Sales','sales'],['Planning','planning'],['Supply chain','supply']].map(([label, href]) => <a key={href} href={`#${href}`} className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-orange-300 hover:text-orange-700">{label}</a>)}</div><Card id="merch" title="Merch - SKU selection and first-offer week" subtitle="Market pulse, trend cues, demand inputs, partner comments, and the full-width first-offer calendar."><div className="space-y-5"><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4"><Metric label="In play" value={String(merchMetrics.inPlay)} note="SKUs placed into a season week." /><Metric label="NA" value={String(merchMetrics.notInPlay)} note="Not currently in the assortment." /><Metric label="Avg first-offer" value={`W${merchMetrics.avgLaunchWeek.toFixed(1)}`} note="Average selected launch week." /><Metric label="Early share" value={pct(merchMetrics.earlyShare * 100)} note="Share launching by week 4." /></div><div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200"><div className="text-sm font-bold text-slate-900">Market pulse</div><div className="mt-2 space-y-1 text-sm leading-7 text-slate-700">{MARKET_PULSE.map((line) => <div key={line}>{line}</div>)}</div></div><div className="grid gap-2 text-xs font-semibold md:grid-cols-2 xl:grid-cols-4"><TrendPill label="Running +25%" tone="emerald" /><TrendPill label="Lifestyle +40%" tone="blue" /><TrendPill label="Green / neutral up" tone="amber" /><TrendPill label="Performance under pressure" tone="rose" /></div><div className="grid gap-4 xl:grid-cols-[1fr_0.9fr]"><div className="rounded-2xl border border-slate-200 bg-white p-4"><div className="text-sm font-bold text-slate-900">Demand inputs</div><div className="mt-3 grid gap-3 sm:grid-cols-2">{segmentDemandInputs.map((entry) => <div key={entry.segment} className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200"><div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">{entry.segment}</div><div className="mt-2 text-xl font-black text-slate-900">{wholeNumber(entry.units)}</div><div className="mt-1 text-xs text-slate-500">Historical signal units implied by current merch selections.</div></div>)}</div></div><div className="rounded-2xl border border-slate-200 bg-white p-4"><div className="text-sm font-bold text-slate-900">Partner comments</div><div className="mt-3 space-y-2">{PARTNER_COMMENTS.map((comment) => <div key={comment} className="rounded-2xl bg-slate-50 p-3 text-sm leading-6 text-slate-700 ring-1 ring-slate-200">{comment}</div>)}</div></div></div><div className="overflow-x-auto pb-2"><div className="grid min-w-[1850px] grid-cols-14 gap-2"><BoardColumn label="NA" count={naSKUs.length} active={draggingSku !== null} onDrop={() => draggingSku && moveToNA(draggingSku)}>{naSKUs.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-400">Empty</div> : null}{naSKUs.map((sku) => <SKUChip key={sku.id} sku={sku} placementLabel="Not in play" isNA onDragStart={() => setDraggingSku(sku.id)} onDragEnd={() => setDraggingSku(null)} onSendToNA={() => moveToNA(sku.id)} onMoveToDefault={() => moveToDefault(sku.id)} />)}</BoardColumn>{WEEKS.map((week) => { const items = selectedSKUs.filter((sku) => (placements[sku.id] ?? NA_WEEK) === week); return <BoardColumn key={week} label={`W${week}`} count={items.length} active={draggingSku !== null} onDrop={() => draggingSku && setPlacement(draggingSku, week)}>{items.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-400">Drop SKUs here</div> : null}{items.map((sku) => <SKUChip key={sku.id} sku={sku} placementLabel={`Launch W${week}`} isNA={false} onDragStart={() => setDraggingSku(sku.id)} onDragEnd={() => setDraggingSku(null)} onSendToNA={() => moveToNA(sku.id)} onMoveToDefault={() => moveToDefault(sku.id)} />)}</BoardColumn>; })}</div></div></div></Card><Card id="sales" title="Sales - monthly sell-in sheet" subtitle="Each SKU has a total volume and a month-by-month booking allocation."><div className="space-y-5"><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4"><Metric label="Booked units" value={wholeNumber(salesTotals.totalUnits)} note="Sum of all SKU volume inputs." /><Metric label="Booking $" value={usd(salesTotals.totalDollars)} note="Monthly units x wholesale price." /><Metric label="M1 share" value={pct(salesTotals.monthOneShare)} note="How front-loaded the sell-in is." /><Metric label="Avg wholesale $" value={usd(salesTotals.averagePrice)} note="Blended across selected SKUs." /></div><div className="space-y-4">{salesRows.map((row) => <div key={row.sku.id} className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm"><div className="grid gap-4 xl:grid-cols-[280px_1fr]"><div className="space-y-3"><div className="flex h-20 w-20 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50"><div className="text-3xl">{row.sku.emoji}</div><div className="mt-1 text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400">IMG</div></div><div><div className="text-lg font-black text-slate-900">{row.sku.name}</div><div className="text-sm text-slate-500">{row.sku.segment} - {row.sku.heroColor} - Launch W{row.launchWeek}</div><div className="mt-1 text-xs text-slate-500">Wholesale {usd(row.sku.wholesalePrice)} - Trend {row.sku.trend} - Demand {row.sku.demand}</div></div><div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200"><div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Total volume</div><input type="number" min={0} value={row.edit.volume} onChange={(e) => setSalesField(row.sku.id, 'volume', Number(e.target.value))} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-base font-semibold text-slate-900" /></div><button type="button" onClick={() => clearSalesOverrides(row.sku.id)} className="rounded-full bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600">Reset row</button></div><div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="grid gap-4 md:grid-cols-3">{MONTH_BUCKETS.map((month, index) => { const field = (['month1','month2','month3'] as const)[index]; const share = row.shares[index] * 100; return <div key={month.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200"><div className="flex items-center justify-between text-xs font-bold text-slate-600"><span>{month.label}</span><span>{pct(share)}</span></div><div className="mt-2 text-sm font-black text-slate-900">{wholeNumber(row.monthUnits[index])} units</div><div className="text-xs text-slate-500">{usd(row.monthlyDollars[index])}</div><input className="mt-3 w-full" type="range" min={0} max={100} value={row.edit[field]} onChange={(e) => setSalesField(row.sku.id, field, Number(e.target.value))} /></div>; })}</div></div></div></div>)}</div></div></Card><Card id="planning" title="Planning - weekly demand plan editor" subtitle="Drag the planning dots directly and compare to bookings and history."><div className="space-y-5"><div className="flex flex-wrap gap-2"><button type="button" onClick={() => setPlanSeries(salesTotals.weeklyUnits.map((value) => Math.round(value)))} className="rounded-full bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700">Reset to bookings</button><button type="button" onClick={() => setPlanSeries(recommendedPlan.map((value) => Math.round(value)))} className="rounded-full bg-orange-100 px-3 py-2 text-xs font-bold text-orange-700">Use suggested plan</button><button type="button" onClick={() => setPlanSeries(historicalDemand.map((value) => Math.round(value)))} className="rounded-full bg-blue-100 px-3 py-2 text-xs font-bold text-blue-700">Match history</button></div><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5"><Metric label="Booking peak" value={wholeNumber(planningMetrics.rawPeak)} note="Peak from monthly sell-in expanded to weeks." /><Metric label="Planned peak" value={wholeNumber(planningMetrics.planPeak)} note="Peak after manual week edits." /><Metric label="Peak reduction" value={pct(planningMetrics.peakReduction)} note="Reduction versus the booking profile." /><Metric label="Gap vs history" value={wholeNumber(planningMetrics.rawGap)} note="Average booking gap versus historical actuals." /><Metric label="Planned gap" value={wholeNumber(planningMetrics.planGap)} note="Average planned gap versus historical actuals." /></div><PlanningInteractiveChart data={planningChartData} onChange={setPlanWeek} /></div></Card><Card id="supply" title="Supply chain - build shift and capacity response" subtitle="Use build timing and capacity to see how the network reacts to the edited weekly demand plan."><div className="space-y-5"><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4"><Metric label="OTIF" value={pct(supplyModel.otif)} note="Share of true demand served on time in full." /><Metric label="Peak inventory" value={wholeNumber(supplyModel.peakInventory)} note="Highest on-hand inventory carried in the simulation." /><Metric label="Prebuild units" value={wholeNumber(supplyModel.prebuildUnits)} note="Units built before week 1 due to the shift setting." /><Metric label="Capacity use" value={pct(supplyModel.capacityUtilization)} note="Utilization across prebuild and season weeks." /></div><div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]"><div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="h-[380px] rounded-2xl bg-white p-3 ring-1 ring-slate-200"><ResponsiveContainer width="100%" height="100%"><ComposedChart data={supplyModel.chartData}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis dataKey="label" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} /><YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} /><Tooltip formatter={(value: number, name: string) => [wholeNumber(value), name]} /><Legend /><ReferenceLine y={peakCapacity} stroke="#64748b" strokeDasharray="5 5" label="Peak capacity" /><Bar dataKey="trueDemand" name="True demand" fill="#3b82f6" radius={[5, 5, 0, 0]} /><Line dataKey="plannedDemand" name="Planned demand" stroke="#64748b" strokeWidth={2.5} dot={false} /><Bar dataKey="production" name="Production" fill="#f97316" radius={[5, 5, 0, 0]} /><Area yAxisId="right" type="monotone" dataKey="inventory" name="Inventory" stroke="#047857" fill="#10b981" fillOpacity={0.12} /></ComposedChart></ResponsiveContainer></div></div><div className="space-y-4"><Slider label="Peak capacity" value={peakCapacity} min={80} max={700} step={10} hint="Moves the capacity line up or down. Higher capacity absorbs more of the planned peak." setValue={setPeakCapacity} /><Slider label="Starting build week" value={buildShiftWeeks} min={0} max={20} hint="How many weeks before the season production begins (longer lead times = earlier build)." setValue={setBuildShiftWeeks} /><div className="rounded-2xl border border-dashed border-slate-300 bg-white p-4 text-sm leading-7 text-slate-700">Supply is still built against the planning curve, but OTIF is evaluated against a separate true-demand curve that blends lagged call-off from bookings with historical demand behavior.</div></div></div></div></Card></div></div>;
}
