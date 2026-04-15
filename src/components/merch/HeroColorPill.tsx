import { heroColorHex } from "./heroColorHex";

/** Prominent swatch + label for SKU cards (hero color name from data). */
export function HeroColorPill({ name }: { name: string }) {
  const hex = heroColorHex(name);
  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <span
        className="h-5 w-5 shrink-0 rounded-full border border-slate-200 shadow-sm ring-2 ring-white"
        style={{ backgroundColor: hex }}
        title={name}
        aria-hidden
      />
      <span className="max-w-[5.5rem] text-right text-[10px] font-black leading-tight text-slate-900">{name}</span>
    </div>
  );
}
