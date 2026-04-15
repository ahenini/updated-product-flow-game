import { useEffect, useMemo, useRef, useState } from 'react';

type Point = {
  week: string;
  bookings: number;
  historical: number;
  plan: number;
};

const WEEKS = Array.from({ length: 13 }, (_, index) => index + 1);
const BOOKING_BASE = [42, 58, 66, 74, 88, 84, 76, 68, 60, 52, 46, 40, 36];
const HISTORICAL_BASE = [34, 40, 49, 57, 66, 70, 68, 63, 57, 51, 46, 42, 38];

function clamp(value: number, min = 0, max = 9999) {
  return Math.max(min, Math.min(max, value));
}

function wholeNumber(value: number) {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value);
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

function normalizeTotal(series: number[], targetTotal: number) {
  if (!Array.isArray(series)) return [];
  const currentTotal = sum(series);
  if (currentTotal <= 0 || targetTotal <= 0) return [...series];
  return series.map((value) => (value / currentTotal) * targetTotal);
}

function smoothSeries(series: number[], passes = 2) {
  let current = Array.isArray(series) ? [...series] : [];

  for (let pass = 0; pass < passes; pass += 1) {
    current = current.map((value, index) => {
      const prev = current[index - 1] ?? value;
      const next = current[index + 1] ?? value;
      return (prev + value * 2 + next) / 4;
    });
  }

  return current;
}

function buildSuggestedPlan(bookings: number[], historical: number[]) {
  const safeBookings = Array.isArray(bookings) ? bookings : [];
  const safeHistorical = Array.isArray(historical) ? historical : [];
  const smoothed = smoothSeries(safeBookings, 3);
  const blended = smoothed.map((value, index) => value * 0.8 + (safeHistorical[index] ?? 0) * 0.2);
  return normalizeTotal(blended, sum(safeBookings));
}

function MetricCard({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
      <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">{label}</div>
      <div className="mt-2 text-2xl font-black text-slate-900">{value}</div>
      <div className="mt-1 text-xs leading-5 text-slate-500">{note}</div>
    </div>
  );
}

export default function NikePlanningSandbox() {
  const [bookingDemand] = useState<number[]>(BOOKING_BASE);
  const [historicalDemand] = useState<number[]>(HISTORICAL_BASE);
  const [plannedDemand, setPlannedDemand] = useState<number[]>(() => buildSuggestedPlan(BOOKING_BASE, HISTORICAL_BASE).map((value) => Math.round(value)));

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragIndexRef = useRef<number | null>(null);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);

  const data: Point[] = useMemo(
    () =>
      WEEKS.map((week, index) => ({
        week: `W${week}`,
        bookings: bookingDemand[index] ?? 0,
        historical: historicalDemand[index] ?? 0,
        plan: plannedDemand[index] ?? 0,
      })),
    [bookingDemand, historicalDemand, plannedDemand],
  );

  const metrics = useMemo(() => {
    const bookingPeak = Math.max(0, ...bookingDemand);
    const planPeak = Math.max(0, ...plannedDemand);
    const historicalPeak = Math.max(0, ...historicalDemand);
    const bookingGap = bookingDemand.reduce((total, value, index) => total + Math.abs(value - (historicalDemand[index] ?? 0)), 0) / Math.max(1, bookingDemand.length);
    const planGap = plannedDemand.reduce((total, value, index) => total + Math.abs(value - (historicalDemand[index] ?? 0)), 0) / Math.max(1, plannedDemand.length);
    return {
      bookingPeak,
      planPeak,
      historicalPeak,
      bookingGap,
      planGap,
      totalBookings: sum(bookingDemand),
      totalPlan: sum(plannedDemand),
    };
  }, [bookingDemand, historicalDemand, plannedDemand]);

  const width = 1200;
  const height = 360;
  const padX = 56;
  const padY = 32;
  const plotWidth = width - padX * 2;
  const plotHeight = height - padY * 2;
  const pointMax = Math.max(10, ...data.map((point) => Math.max(point.bookings, point.historical, point.plan)));
  const maxValue = pointMax * 1.3;

  function valueToY(value: number) {
    return height - padY - (clamp(value, 0, maxValue) / maxValue) * plotHeight;
  }

  function yToValue(y: number) {
    const clampedY = Math.max(padY, Math.min(height - padY, y));
    return ((height - padY - clampedY) / plotHeight) * maxValue;
  }

  function clientToSvgPoint(clientX: number, clientY: number) {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const x = ((clientX - rect.left) / rect.width) * width;
    const y = ((clientY - rect.top) / rect.height) * height;
    return { x, y };
  }

  function weekIndexFromClientX(clientX: number) {
    const point = clientToSvgPoint(clientX, 0);
    if (!point) return null;
    const fraction = (point.x - padX) / plotWidth;
    const index = Math.round(fraction * (data.length - 1));
    if (index < 0 || index >= data.length) return null;
    return index;
  }

  function updatePlanFromPointer(clientX: number, clientY: number) {
    const point = clientToSvgPoint(clientX, clientY);
    if (!point) return;
    const weekIndex = weekIndexFromClientX(clientX);
    if (weekIndex === null) return
    const nextValue = Math.max(0, Math.round(yToValue(point.y)));
    setPlannedDemand((previous) => previous.map((value, index) => (index === weekIndex ? nextValue : value)));
  }

  useEffect(() => {
    function onMove(event: PointerEvent) {
      if (dragIndexRef.current === null) return;
      updatePlanFromPointer(event.clientX, event.clientY);
    }

    function onUp() {
      dragIndexRef.current = null;
      setDraggingIndex(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    }

    if (draggingIndex !== null) {
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    }

    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [draggingIndex]);

  function resetToBookings() {
    setPlannedDemand(bookingDemand.map((value) => Math.round(value)));
  }

  function resetToHistorical() {
    setPlannedDemand(historicalDemand.map((value) => Math.round(value)));
  }

  function useSuggestedPlan() {
    setPlannedDemand(buildSuggestedPlan(bookingDemand, historicalDemand).map((value) => Math.round(value)));
  }

  function normalizePlanToBookings() {
    setPlannedDemand((previous) => normalizeTotal(previous, sum(bookingDemand)).map((value) => Math.round(value)));
  }

  const bookingsPath = data.map((point, index) => {
    const x = padX + (plotWidth * index) / Math.max(1, data.length - 1);
    const y = valueToY(point.bookings);
    return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
  }).join(' ');

  const historicalPath = data.map((point, index) => {
    const x = padX + (plotWidth * index) / Math.max(1, data.length - 1);
    const y = valueToY(point.historical);
    return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
  }).join(' ');

  const plannedPath = data.map((point, index) => {
    const x = padX + (plotWidth * index) / Math.max(1, data.length - 1);
    const y = valueToY(point.plan);
    return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
  }).join(' ');

  return (
    <div className="min-h-screen bg-slate-100 p-6 text-slate-900">
      <div className="mx-auto max-w-7xl space-y-6">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="inline-flex rounded-full bg-orange-100 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-orange-700">Planning sandbox</div>
              <h1 className="mt-3 text-3xl font-black tracking-tight">Drag the red plan points directly</h1>
              <p className="mt-2 max-w-3xl text-sm leading-7 text-slate-600">This is a stripped-down planning workspace. Use it to test the weekly demand shape before reconnecting it to the rest of the round.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:w-[680px] xl:grid-cols-4">
              <MetricCard label="Booking peak" value={wholeNumber(metrics.bookingPeak)} note="Peak weekly bookings." />
              <MetricCard label="Plan peak" value={wholeNumber(metrics.planPeak)} note="Peak after manual shaping." />
              <MetricCard label="Booking gap" value={wholeNumber(metrics.bookingGap)} note="Avg gap vs historical." />
              <MetricCard label="Plan gap" value={wholeNumber(metrics.planGap)} note="Avg gap vs historical." />
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap gap-2">
            <button onClick={resetToBookings} className="rounded-full bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700">Reset to bookings</button>
            <button onClick={useSuggestedPlan} className="rounded-full bg-orange-100 px-3 py-2 text-xs font-bold text-orange-700">Use suggested plan</button>
            <button onClick={resetToHistorical} className="rounded-full bg-blue-100 px-3 py-2 text-xs font-bold text-blue-700">Match history</button>
            <button onClick={normalizePlanToBookings} className="rounded-full bg-emerald-100 px-3 py-2 text-xs font-bold text-emerald-700">Normalize shape to total bookings</button>
          </div>

          <div ref={wrapperRef} className="rounded-2xl border border-slate-200 bg-white p-3 ring-1 ring-slate-200">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-slate-900">Interactive weekly plan</div>
                <div className="text-xs text-slate-500">Drag the orange dots up or down to set the planned demand level for each week.</div>
              </div>
              <div className="flex flex-wrap gap-3 text-[11px] font-semibold text-slate-600">
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-slate-300" />Bookings</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-500" />Historical</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-orange-500" />Planned</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} className="min-w-[1200px] w-full select-none">
                {Array.from({ length: 5 }).map((_, gridIndex) => {
                  const y = padY + (plotHeight * gridIndex) / 4;
                  return <line key={gridIndex} x1={padX} x2={width - padX} y1={y} y2={y} stroke="#e2e8f0" strokeDasharray="4 4" />;
                })}

                <path d={bookingsPath} fill="none" stroke="#94a3b8" strokeWidth="2.5" />
                <path d={historicalPath} fill="none" stroke="#3b82f6" strokeDasharray="6 4" strokeWidth="2.5" />
                <path d={plannedPath} fill="none" stroke="#ea580c" strokeWidth="3" />

                {data.map((point, index) => {
                  const x = padX + (plotWidth * index) / Math.max(1, data.length - 1);
                  const bookingsHeight = (point.bookings / maxValue) * plotHeight;
                  return (
                    <g key={point.week}>
                      <rect x={x - 8} y={height - padY - bookingsHeight} width="16" height={bookingsHeight} rx="6" fill="#cbd5e1" opacity="0.75" />
                      <circle
                        cx={x}
                        cy={valueToY(point.plan)}
                        r="8"
                        fill="#ea580c"
                        stroke="#fff"
                        strokeWidth="2"
                        style={{ cursor: 'grab' }}
                        onPointerDown={(event) => {
                          event.preventDefault();
                          dragIndexRef.current = index;
                          setDraggingIndex(index);
                          updatePlanFromPointer(event.clientX, event.clientY);
                        }}
                      />
                      <text x={x} y={height - 8} textAnchor="middle" fontSize="10" fill="#64748b">{point.week}</text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
