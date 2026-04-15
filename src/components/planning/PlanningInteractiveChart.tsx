import { useEffect, useRef, useState } from "react";

export type PlanningPoint = { week: string; raw: number; historical: number; plan: number };

export function PlanningInteractiveChart({
  data,
  onChange,
  readOnly = false,
}: {
  data: PlanningPoint[];
  onChange: (weekIndex: number, value: number) => void;
  /** When true, disables drag and keyboard edits (e.g. Round 1 plan locked to bookings). */
  readOnly?: boolean;
}) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingIndexRef = useRef<number | null>(null);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const width = 1200;
  const height = 340;
  const paddingX = 56;
  const paddingY = 28;
  const plotWidth = width - paddingX * 2;
  const plotHeight = height - paddingY * 2;
  const pointMax = Math.max(10, ...data.map((point) => Math.max(point.raw, point.historical, point.plan)));
  const maxValue = pointMax * 1.25;
  const valueToY = (value: number) => height - paddingY - (value / maxValue) * plotHeight;
  const yToValue = (y: number) => {
    const clampedY = Math.max(paddingY, Math.min(height - paddingY, y));
    return ((height - paddingY - clampedY) / plotHeight) * maxValue;
  };
  const clientToSvgPoint = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return { x: ((clientX - rect.left) / rect.width) * width, y: ((clientY - rect.top) / rect.height) * height };
  };
  const weekIndexFromClientX = (clientX: number) => {
    const point = clientToSvgPoint(clientX, 0);
    if (!point) return null;
    const fraction = (point.x - paddingX) / plotWidth;
    const index = Math.round(fraction * (data.length - 1));
    return index < 0 || index >= data.length ? null : index;
  };
  const updateFromPointer = (clientX: number, clientY: number) => {
    if (readOnly) return;
    const point = clientToSvgPoint(clientX, clientY);
    if (!point) return;
    const index = weekIndexFromClientX(clientX);
    if (index === null) return;
    onChange(index, Math.max(0, Math.round(yToValue(point.y))));
  };

  useEffect(() => {
    if (readOnly) return;
    const onMove = (event: PointerEvent) => {
      if (draggingIndexRef.current === null) return;
      updateFromPointer(event.clientX, event.clientY);
    };
    const onUp = () => {
      draggingIndexRef.current = null;
      setDraggingIndex(null);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    if (draggingIndex !== null) {
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    }
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [draggingIndex, data.length, readOnly]);

  const bookingsPath = data
    .map((point, index) => {
      const x = paddingX + (plotWidth * index) / Math.max(1, data.length - 1);
      const y = valueToY(point.raw);
      return `${index === 0 ? "M" : "L"} ${x} ${y}`;
    })
    .join(" ");
  const historicalPath = data
    .map((point, index) => {
      const x = paddingX + (plotWidth * index) / Math.max(1, data.length - 1);
      const y = valueToY(point.historical);
      return `${index === 0 ? "M" : "L"} ${x} ${y}`;
    })
    .join(" ");
  const plannedPath = data
    .map((point, index) => {
      const x = paddingX + (plotWidth * index) / Math.max(1, data.length - 1);
      const y = valueToY(point.plan);
      return `${index === 0 ? "M" : "L"} ${x} ${y}`;
    })
    .join(" ");

  return (
    <div
      ref={wrapperRef}
      className={`rounded-2xl border border-slate-200 bg-white p-3 ring-1 ring-slate-200 ${
        readOnly ? "opacity-95" : ""
      }`}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-bold text-slate-900">
            {readOnly ? "Weekly plan (read-only)" : "Interactive weekly plan"}
          </div>
          <div className="text-xs text-slate-500">
            {readOnly
              ? "Planned demand is shown in orange; editing is disabled for this round."
              : "Drag the orange dots up or down to set planned demand for each week."}
          </div>
        </div>
      </div>
      <div className="overflow-x-auto">
        <svg
          ref={svgRef}
          role="img"
          aria-label={
            readOnly
              ? "Weekly planning chart. Planned demand shown as orange line; not editable."
              : "Weekly planning chart. Drag orange points to edit planned demand."
          }
          viewBox={`0 0 ${width} ${height}`}
          className="min-w-[1200px] w-full select-none"
        >
          {Array.from({ length: 5 }).map((_, i) => {
            const y = paddingY + (plotHeight * i) / 4;
            return (
              <line
                key={i}
                x1={paddingX}
                x2={width - paddingX}
                y1={y}
                y2={y}
                stroke="#f1f5f9"
                strokeWidth={1}
                strokeDasharray="6 10"
              />
            );
          })}
          <path d={bookingsPath} fill="none" stroke="#94a3b8" strokeWidth="2.5" />
          <path d={historicalPath} fill="none" stroke="#3b82f6" strokeDasharray="8 7" strokeWidth="1.75" opacity={0.9} />
          <path d={plannedPath} fill="none" stroke="#ea580c" strokeWidth="3" />
          {data.map((point, index) => {
            const x = paddingX + (plotWidth * index) / Math.max(1, data.length - 1);
            const barHeight = (point.raw / maxValue) * plotHeight;
            return (
              <g key={point.week}>
                <rect
                  x={x - 8}
                  y={height - paddingY - barHeight}
                  width="16"
                  height={barHeight}
                  rx="6"
                  fill="#cbd5e1"
                  opacity="0.75"
                />
                <circle
                  cx={x}
                  cy={valueToY(point.plan)}
                  r="8"
                  fill="#ea580c"
                  stroke="#fff"
                  strokeWidth="2"
                  className={
                    readOnly
                      ? "pointer-events-none opacity-90"
                      : "focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-orange-500"
                  }
                  style={{ cursor: readOnly ? "default" : "grab" }}
                  tabIndex={readOnly ? -1 : 0}
                  aria-label={`Week ${point.week} planned units ${Math.round(point.plan)}`}
                  onPointerDown={
                    readOnly
                      ? undefined
                      : (event) => {
                          event.preventDefault();
                          draggingIndexRef.current = index;
                          setDraggingIndex(index);
                          updateFromPointer(event.clientX, event.clientY);
                        }
                  }
                  onKeyDown={
                    readOnly
                      ? undefined
                      : (e) => {
                          const step = e.shiftKey ? 10 : 2;
                          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                            e.preventDefault();
                            const delta = e.key === "ArrowUp" ? step : -step;
                            onChange(index, Math.max(0, Math.round(point.plan + delta)));
                          }
                        }
                  }
                />
                <text x={x} y={height - 8} textAnchor="middle" fontSize="10" fill="#64748b">
                  {point.week}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
