export function clamp(value: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

export function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

export function normalizeSeriesTotal(series: number[], targetTotal: number) {
  const currentTotal = sum(series);
  if (currentTotal <= 0 || targetTotal <= 0) return [...series];
  return series.map((value) => (value / currentTotal) * targetTotal);
}

export function normalizeShares(a: number, b: number, c: number) {
  const t = a + b + c;
  if (t <= 0) return [1 / 3, 1 / 3, 1 / 3] as const;
  return [a / t, b / t, c / t] as const;
}

export function smoothSeries(series: number[], strength: number) {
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

export function blendToHistorical(series: number[], historical: number[], strength: number) {
  if (strength <= 0) return [...series];
  const blend = strength / 100;
  return series.map((value, index) => value * (1 - blend) + historical[index] * blend);
}

export function usd(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

export function wholeNumber(value: number) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

export function pct(value: number) {
  return `${Math.round(value)}%`;
}
