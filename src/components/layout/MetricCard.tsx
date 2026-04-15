export type MetricTargetStatus = "over" | "under" | "on";

const TARGET_BADGE: Record<
  MetricTargetStatus,
  { text: string; className: string }
> = {
  over: { text: "Above target", className: "bg-amber-50 text-amber-900 ring-amber-200/80" },
  under: { text: "Below target", className: "bg-sky-50 text-sky-900 ring-sky-200/80" },
  on: { text: "On target", className: "bg-emerald-50 text-emerald-900 ring-emerald-200/80" },
};

export function MetricCard({
  label,
  value,
  note,
  targetStatus,
}: {
  label: string;
  value: string;
  note: string;
  /** When set, shows how the metric compares to its goal. */
  targetStatus?: MetricTargetStatus;
}) {
  const badge = targetStatus ? TARGET_BADGE[targetStatus] : null;
  return (
    <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
      <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">{label}</div>
      <div className="mt-2 text-2xl font-black text-slate-900">{value}</div>
      {badge ? (
        <div
          className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ${badge.className}`}
        >
          {badge.text}
        </div>
      ) : null}
      <div className="mt-1 text-xs leading-5 text-slate-500">{note}</div>
    </div>
  );
}
