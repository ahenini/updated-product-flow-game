import type { CallOffMode, PartnerCallOffShapes } from "./types";

/**
 * Fallback when `partner_calloff_shapes.csv` is missing or invalid.
 * Matches the legacy formula: front `1.55 - (i/(n-1))*0.7`, back `0.75 + (i/(n-1))*0.85`, balanced all 1s; n = 13.
 */
export const DEFAULT_PARTNER_CALLOFF_SHAPES: PartnerCallOffShapes = {
  balanced: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  front: [
    1.55, 1.491667, 1.433333, 1.375, 1.316667, 1.258333, 1.2, 1.141667, 1.083333, 1.025, 0.966667,
    0.908333, 0.85,
  ],
  back: [
    0.75, 0.820833, 0.891667, 0.9625, 1.033333, 1.104167, 1.175, 1.245833, 1.316667, 1.3875, 1.458333,
    1.529167, 1.6,
  ],
};

export function cloneDefaultPartnerCallOffShapes(): PartnerCallOffShapes {
  return {
    balanced: [...DEFAULT_PARTNER_CALLOFF_SHAPES.balanced],
    front: [...DEFAULT_PARTNER_CALLOFF_SHAPES.front],
    back: [...DEFAULT_PARTNER_CALLOFF_SHAPES.back],
  };
}

/** Ensures all three modes exist; fills missing modes from `defaults`. */
export function mergePartnerCallOffShapes(
  partial: Partial<PartnerCallOffShapes>,
  defaults: PartnerCallOffShapes,
): PartnerCallOffShapes {
  const pick = (mode: CallOffMode) =>
    partial[mode]?.length ? [...partial[mode]!] : [...defaults[mode]];
  return {
    balanced: pick("balanced"),
    front: pick("front"),
    back: pick("back"),
  };
}
