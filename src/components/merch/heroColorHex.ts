/** Maps workshop hero color names (CSV) to display swatch hex; fallback for unknown. */
const HERO_HEX: Record<string, string> = {
  Volt: "#84cc16",
  Crimson: "#dc2626",
  Blue: "#2563eb",
  White: "#f8fafc",
  Navy: "#1e3a5f",
  Black: "#171717",
  Green: "#16a34a",
  Grey: "#94a3b8",
  Sail: "#f5f5f0",
  Red: "#ef4444",
  Tan: "#b45309",
  Pink: "#ec4899",
  Purple: "#9333ea",
  Orange: "#ea580c",
  Teal: "#0d9488",
  Mint: "#6ee7b7",
  Cyan: "#06b6d4",
  Lime: "#65a30d",
  Brown: "#92400e",
  Stone: "#78716c",
  Yellow: "#eab308",
  Royal: "#1d4ed8",
  Sand: "#d6d3d1",
};

export function heroColorHex(name: string): string {
  const key = name.trim();
  return HERO_HEX[key] ?? "#94a3b8";
}
