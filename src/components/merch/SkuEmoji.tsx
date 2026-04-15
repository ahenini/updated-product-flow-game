import { useState } from "react";
import type { Sku } from "@/data/types";
import { resolveSkuCardImageSrc } from "./resolveSkuCardImageSrc";

export function SkuEmoji({
  sku,
  size = "md",
  className = "",
}: {
  sku: Pick<Sku, "emoji" | "imageUrl" | "name" | "segment">;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const box =
    size === "lg"
      ? "h-24 w-24 min-h-24 min-w-24 text-6xl"
      : size === "md"
        ? "h-20 w-20 min-h-20 min-w-20 text-5xl"
        : "h-14 w-14 min-h-14 min-w-14 text-4xl";

  const src = resolveSkuCardImageSrc(sku);

  if (!imgFailed) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white ${box} ${className}`}
      >
        <img
          src={src}
          alt=""
          className="h-full w-full object-contain p-1"
          loading="lazy"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-slate-50 leading-none ${box} ${className}`}
      aria-hidden
    >
      <span className="select-none">{sku.emoji}</span>
    </div>
  );
}
