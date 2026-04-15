import type { ButtonHTMLAttributes, ReactNode } from "react";

export function PillButton({
  active,
  children,
  ...rest
}: { active?: boolean; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`rounded-full border px-4 py-2 text-sm font-semibold shadow-sm transition ${
        active
          ? "border-orange-300 bg-orange-50 text-orange-800"
          : "border-slate-200 bg-white text-slate-700 hover:border-orange-200"
      }`}
      {...rest}
    >
      {children}
    </button>
  );
}
