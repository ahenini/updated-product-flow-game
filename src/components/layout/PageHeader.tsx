import type { ReactNode } from "react";

export function PageHeader({
  badge,
  title,
  description,
  children,
}: {
  badge?: string;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      {badge ? (
        <div className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-slate-700">
          {badge}
        </div>
      ) : null}
      <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-900">{title}</h1>
      {description ? <p className="mt-2 max-w-4xl text-sm leading-7 text-slate-600">{description}</p> : null}
      {children ? <div className="mt-4">{children}</div> : null}
    </section>
  );
}
