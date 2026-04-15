import type { Sku } from "@/data/types";

const SEGMENT_SLUG: Record<string, string> = {
  Running: "running",
  Tennis: "tennis",
  Lifestyle: "lifestyle",
  Basketball: "basketball",
  Training: "training",
  Golf: "golf",
  Kids: "kids",
  Trail: "trail",
  Soccer: "soccer",
  Recovery: "recovery",
};

/** True when the string is a real URL/path to an image asset (not a style code like IF4x). */
export function isUsableAssetUrl(url: string): boolean {
  const t = url.trim();
  if (!t) return false;
  if (/^https?:\/\//i.test(t)) return true;
  if (t.startsWith("data:")) return true;
  if (t.startsWith("/")) return true;
  if (t.startsWith("./") || t.startsWith("../")) {
    return /\.[a-z0-9]{2,4}(\?[^/]*)?$/i.test(t);
  }
  if (/\.(png|jpe?g|gif|webp|svg|avif)(\?[^/]*)?$/i.test(t)) return true;
  return false;
}

/** Prefer a valid `imageUrl`; otherwise a bundled segment illustration. */
export function resolveSkuCardImageSrc(sku: Pick<Sku, "imageUrl" | "segment">): string {
  const raw = sku.imageUrl?.trim() ?? "";
  if (raw && isUsableAssetUrl(raw)) return raw;
  const slug = SEGMENT_SLUG[sku.segment] ?? "lifestyle";
  return `/images/skus/${slug}.svg`;
}
