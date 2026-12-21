"use client";

import { useText } from "@/components/text-provider";
import { HeadFigure } from "@/features/episodes/components/head-figure";
import type { Tally } from "../domain/stats";

/**
 * Where pain was recorded, darker where it was more often. Every shade has its
 * count written on it, and the caller lists the same figures in words.
 */
export function PainMap({ tally }: { tally: Tally }) {
  const { t } = useText();
  const counts = new Map(tally.items.map(({ id, count }) => [id, count]));
  const paint = (id: string) => {
    const count = counts.get(id);
    return count
      ? { color: "var(--migraine)", strength: 0.2 + (0.6 * count) / tally.answered }
      : null;
  };
  return (
    <div className="mx-auto grid max-w-md grid-cols-2 gap-4">
      {(["front", "back"] as const).map((side) => (
        <figure key={side}>
          <HeadFigure side={side} paint={paint} counts={counts} className="w-full" />
          <figcaption className="text-center text-sm text-text-muted">
            {side === "front" ? t("head.frontMirrored") : t("head.back")}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
