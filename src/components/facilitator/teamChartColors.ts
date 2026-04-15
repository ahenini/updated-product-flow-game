const PALETTE = [
  "#2563eb",
  "#059669",
  "#d97706",
  "#7c3aed",
  "#db2777",
  "#0891b2",
  "#ea580c",
  "#64748b",
  "#65a30d",
  "#e11d48",
];

export function teamChartColor(teamId: number): string {
  return PALETTE[(Math.max(0, teamId) - 1) % PALETTE.length];
}
