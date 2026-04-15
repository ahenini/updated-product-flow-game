import type { Sku } from "@/data/types";

export type CountShare = {
  key: string;
  count: number;
  /** Percent of current selection (0–100). */
  pctOfSelection: number;
};

export type MerchPortfolioBreakdown = {
  count: number;
  /** Null when nothing selected. */
  pctNew: number | null;
  pctCarryover: number | null;
  bySegment: CountShare[];
  byColor: CountShare[];
  sumSelectedDemand: number;
  /** Sum of demand for the top `count` SKUs in the catalog (same count as selection). */
  benchmarkTopKDemandSum: number;
  demandCoveragePct: number;
};

function countByKey(skus: Sku[], keyFn: (s: Sku) => string): Map<string, number> {
  const m = new Map<string, number>();
  for (const s of skus) {
    const k = keyFn(s);
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
}

function toShares(m: Map<string, number>, n: number): CountShare[] {
  if (n <= 0) return [];
  return [...m.entries()]
    .map(([key, count]) => ({
      key,
      count,
      pctOfSelection: (count / n) * 100,
    }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}

/** Sum of demand for the top `k` SKUs in the catalog by demand (desc). */
export function benchmarkTopKDemandSum(catalog: Sku[], k: number): number {
  if (!catalog.length || k <= 0) return 0;
  const kk = Math.min(k, catalog.length);
  const sorted = [...catalog].sort((a, b) => b.demand - a.demand);
  let sum = 0;
  for (let i = 0; i < kk; i++) sum += sorted[i].demand;
  return sum;
}

/**
 * Portfolio mix for the current merch selection vs demand sum of the top N catalog SKUs, where N = selection size.
 */
export function computeMerchPortfolioBreakdown(selected: Sku[], catalog: Sku[]): MerchPortfolioBreakdown {
  const n = selected.length;
  const benchmarkSum = benchmarkTopKDemandSum(catalog, n);
  let carry = 0;
  let sumSelectedDemand = 0;
  for (const s of selected) {
    if (s.isCarryover) carry += 1;
    sumSelectedDemand += s.demand;
  }
  const newCount = n - carry;
  const pctCarryover = n > 0 ? (carry / n) * 100 : null;
  const pctNew = n > 0 ? (newCount / n) * 100 : null;

  const demandCoveragePct =
    benchmarkSum > 0 ? Math.min(100, (sumSelectedDemand / benchmarkSum) * 100) : 0;

  return {
    count: n,
    pctNew,
    pctCarryover,
    bySegment: toShares(countByKey(selected, (s) => s.segment), n),
    byColor: toShares(countByKey(selected, (s) => s.heroColor), n),
    sumSelectedDemand,
    benchmarkTopKDemandSum: benchmarkSum,
    demandCoveragePct,
  };
}

/** Collapse tail rows into a single "Other" row for compact UI. */
export function compactShares(shares: CountShare[], maxVisible: number): CountShare[] {
  if (shares.length <= maxVisible) return shares;
  const head = shares.slice(0, maxVisible);
  const tail = shares.slice(maxVisible);
  const count = tail.reduce((a, r) => a + r.count, 0);
  const pct = tail.reduce((a, r) => a + r.pctOfSelection, 0);
  return [...head, { key: "Other", count, pctOfSelection: pct }];
}
