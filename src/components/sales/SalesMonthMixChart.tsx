import { useEffect, useRef, useState } from "react";
import type { Sku } from "@/data/types";
import { MONTH_BUCKETS } from "@/simulation/constants";
import type { SalesEdit } from "@/simulation/engine";
import {
  applyMonthMixDrag,
  applyMonthMixKeyboard,
  buildDefaultSalesEdit,
  isMonthBucketAvailableForLaunch,
  renormalizeMonthMixShape,
} from "@/simulation/engine";

const width = 720;
/** Compact strip — smaller than prior 100px chart height. */
const height = 84;
const paddingX = 36;
const paddingY = 8;

export function SalesMonthMixChart({
  sku,
  launchWeek,
  edit,
  onMixCommit,
}: {
  sku: Sku;
  launchWeek: number;
  edit: Pick<SalesEdit, "month1" | "month2" | "month3" | "volume">;
  onMixCommit: (next: Pick<SalesEdit, "month1" | "month2" | "month3">) => void;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingIndexRef = useRef<number | null>(null);
  const editRef = useRef(edit);
  const onMixCommitRef = useRef(onMixCommit);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);

  useEffect(() => {
    editRef.current = edit;
  }, [edit]);
  useEffect(() => {
    onMixCommitRef.current = onMixCommit;
  }, [onMixCommit]);

  const plotWidth = width - paddingX * 2;
  const plotHeight = height - paddingY * 2;
  const maxValue = 100;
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

  const monthIndexFromClientX = (clientX: number) => {
    const point = clientToSvgPoint(clientX, 0);
    if (!point) return null;
    const fraction = (point.x - paddingX) / plotWidth;
    const index = Math.round(fraction * 2);
    return index < 0 || index > 2 ? null : index;
  };

  const baseDefault = renormalizeMonthMixShape(buildDefaultSalesEdit(sku, launchWeek), launchWeek);
  const refValues = [baseDefault.month1, baseDefault.month2, baseDefault.month3];
  const planValues = [edit.month1, edit.month2, edit.month3];

  const refPath = MONTH_BUCKETS.map((_, index) => {
    const x = paddingX + (plotWidth * index) / 2;
    const y = valueToY(refValues[index]);
    return `${index === 0 ? "M" : "L"} ${x} ${y}`;
  }).join(" ");

  const planPath = MONTH_BUCKETS.map((_, index) => {
    const x = paddingX + (plotWidth * index) / 2;
    const y = valueToY(planValues[index]);
    return `${index === 0 ? "M" : "L"} ${x} ${y}`;
  }).join(" ");

  const updateFromPointer = (clientX: number, clientY: number) => {
    const point = clientToSvgPoint(clientX, clientY);
    if (!point) return;
    const index = monthIndexFromClientX(clientX);
    if (index === null) return;
    if (!isMonthBucketAvailableForLaunch(index, launchWeek)) return;
    const target = Math.max(0, Math.min(100, Math.round(yToValue(point.y))));
    const full: SalesEdit = {
      volume: editRef.current.volume,
      month1: editRef.current.month1,
      month2: editRef.current.month2,
      month3: editRef.current.month3,
    };
    const next = applyMonthMixDrag(full, launchWeek, index as 0 | 1 | 2, target);
    onMixCommitRef.current({ month1: next.month1, month2: next.month2, month3: next.month3 });
  };

  useEffect(() => {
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
  }, [draggingIndex, launchWeek]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-1.5 ring-1 ring-slate-200">
      <div className="mb-0.5">
        <div className="text-xs font-bold text-slate-900">Monthly mix (shape)</div>
        <div className="text-[10px] leading-tight text-slate-500">
          Drag points for % of volume by month. Volume is set on the left.
        </div>
      </div>
      <div className="overflow-x-auto">
        <svg
          ref={svgRef}
          role="img"
          aria-label="Monthly sales mix chart. Drag orange points to adjust percent by month."
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[280px] max-w-full select-none"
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
                strokeDasharray="5 9"
              />
            );
          })}
          <text x={paddingX - 2} y={paddingY + 3} fontSize="6" fill="#94a3b8" textAnchor="end" className="select-none">
            100%
          </text>
          <text x={paddingX - 2} y={height - paddingY} fontSize="6" fill="#94a3b8" textAnchor="end" className="select-none">
            0%
          </text>
          <path d={refPath} fill="none" stroke="#cbd5e1" strokeWidth={1} strokeDasharray="5 6" opacity={0.85} />
          <path d={planPath} fill="none" stroke="#ea580c" strokeWidth="1.75" />
          {MONTH_BUCKETS.map((month, index) => {
            const x = paddingX + (plotWidth * index) / 2;
            const available = isMonthBucketAvailableForLaunch(index, launchWeek);
            const v = planValues[index];
            const cy = valueToY(v);
            return (
              <g key={month.id}>
                <circle
                  cx={x}
                  cy={cy}
                  r={available ? 4 : 3}
                  fill={available ? "#ea580c" : "#cbd5e1"}
                  stroke="#fff"
                  strokeWidth="1.25"
                  className={
                    available
                      ? "focus:outline focus:outline-2 focus:outline-offset-1 focus:outline-orange-500"
                      : "pointer-events-none opacity-70"
                  }
                  style={{ cursor: available ? "grab" : "default" }}
                  tabIndex={available ? 0 : -1}
                  aria-label={`${month.label} mix ${Math.round(v)} percent`}
                  onPointerDown={
                    available
                      ? (event) => {
                          event.preventDefault();
                          draggingIndexRef.current = index;
                          setDraggingIndex(index);
                          updateFromPointer(event.clientX, event.clientY);
                        }
                      : undefined
                  }
                  onKeyDown={
                    available
                      ? (e) => {
                          const step = e.shiftKey ? 5 : 1;
                          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                            e.preventDefault();
                            const delta = e.key === "ArrowUp" ? step : -step;
                            const full: SalesEdit = {
                              volume: editRef.current.volume,
                              month1: editRef.current.month1,
                              month2: editRef.current.month2,
                              month3: editRef.current.month3,
                            };
                            const next = applyMonthMixKeyboard(full, launchWeek, index as 0 | 1 | 2, delta);
                            onMixCommitRef.current({ month1: next.month1, month2: next.month2, month3: next.month3 });
                          }
                        }
                      : undefined
                  }
                />
                <text x={x} y={height - 3} textAnchor="middle" fontSize="6" fill="#64748b" fontWeight={600} className="select-none">
                  {month.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-0.5 flex flex-wrap gap-3 text-[9px] text-slate-500">
        <span>
          <span className="inline-block h-1.5 w-3 rounded border border-slate-300 border-dashed bg-transparent align-middle" />{" "}
          Suggested
        </span>
        <span>
          <span className="inline-block h-1.5 w-3 rounded bg-orange-600 align-middle" /> Yours
        </span>
      </div>
    </div>
  );
}
