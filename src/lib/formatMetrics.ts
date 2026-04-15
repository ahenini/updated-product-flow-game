/** Shared metric string formatters for workshop / comparison / facilitator views. */

export function fmtPct(value: number): string {
  return `${Math.round(value)}%`;
}

export function fmtWhole(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

export function fmtUsdMillions(value: number): string {
  return `$${value.toFixed(1)}M`;
}
