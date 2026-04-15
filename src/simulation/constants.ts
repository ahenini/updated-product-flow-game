export const WEEK_COUNT = 13;
export const NA_WEEK = 0;

/** Round 1: every selected SKU is modeled as launching this week (overrides SKU default for placements only). */
export const ROUND1_LAUNCH_WEEK = 1;

export const WEEKS = Array.from({ length: WEEK_COUNT }, (_, i) => i + 1);

export const MONTH_BUCKETS = [
  { id: 1, label: "M1", weeks: [1, 2, 3, 4] as const },
  { id: 2, label: "M2", weeks: [5, 6, 7, 8] as const },
  { id: 3, label: "M3", weeks: [9, 10, 11, 12, 13] as const },
] as const;
