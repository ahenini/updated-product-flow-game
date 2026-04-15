/** Round 1 merchandising guideposts (not hard gates). */
export const ROUND1_MERCH_TARGETS = {
  /** Target number of SKUs in the seasonal assortment. */
  assortmentSize: 20,
  /** Target share of New (non-carryover) SKUs, 0–100. */
  pctNew: 45,
  /** Target share of Carryover SKUs, 0–100. */
  pctCarryover: 55,
} as const;
