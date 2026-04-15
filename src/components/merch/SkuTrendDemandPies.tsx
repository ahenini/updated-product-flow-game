const TREND_STROKE = "#3b82f6";
const DEMAND_STROKE = "#8b5cf6";
const TRACK = "#e2e8f0";

function DonutGauge({
  value,
  stroke,
  label,
  ariaLabel,
}: {
  value: number;
  stroke: string;
  label: string;
  ariaLabel: string;
}) {
  const size = 36;
  const cx = size / 2;
  const cy = size / 2;
  const r = 13;
  const strokeW = 3;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  const dash = (pct / 100) * c;

  return (
    <div className="flex flex-col items-center gap-0.5">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="shrink-0"
        role="img"
        aria-label={ariaLabel}
      >
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={TRACK}
          strokeWidth={strokeW}
        />
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth={strokeW}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
          transform={`rotate(-90 ${cx} ${cy})`}
        />
      </svg>
      <span className="text-[8px] font-bold uppercase tracking-wide text-slate-500">{label}</span>
    </div>
  );
}

/** Dual mini donut gauges: each arc = score as % of 100 (0–100 scale). */
export function SkuTrendDemandPies({ trend, demand }: { trend: number; demand: number }) {
  return (
    <div className="flex items-end justify-center gap-3" title={`Trend ${trend}, Demand ${demand}`}>
      <DonutGauge value={trend} stroke={TREND_STROKE} label="Trend" ariaLabel={`Trend score ${trend} out of 100`} />
      <DonutGauge value={demand} stroke={DEMAND_STROKE} label="Demand" ariaLabel={`Demand score ${demand} out of 100`} />
    </div>
  );
}
