"use client";

import { cn } from "cn";
import { useText } from "@/components/text-provider";
import type { Split } from "../domain/spread";

/** Stripes, so that the two kinds differ without colour, and on paper. */
const FILL = {
  migraine: { backgroundColor: "var(--migraine)" },
  other: {
    backgroundImage:
      "repeating-linear-gradient(135deg, var(--headache) 0 3px, var(--surface) 3px 6px)",
    boxShadow: "inset 0 0 0 1.5px var(--headache)",
  },
} as const;

/** Migraine and the rest, end to end. The caller writes the figures beside it. */
export function SplitBar({
  split: { migraine, other },
  max,
  vertical = false,
}: {
  split: Split;
  /** The value that fills the whole length. */
  max: number;
  vertical?: boolean;
}) {
  const parts = ([["migraine", migraine], ["other", other]] as const).filter(([, n]) => n > 0);
  return (
    <span
      aria-hidden
      className={cn("flex gap-0.5", vertical ? "h-full w-full flex-col-reverse" : "h-3 w-full")}
    >
      {parts.map(([kind, value], i) => (
        <span
          key={kind}
          data-part={kind}
          className={cn(
            "block [print-color-adjust:exact]",
            i === parts.length - 1 && (vertical ? "rounded-t" : "rounded-r"),
          )}
          style={{ ...FILL[kind], [vertical ? "height" : "width"]: `${(value / max) * 100}%` }}
        />
      ))}
    </span>
  );
}

export function SplitKey({ unit }: { unit: "days" | "episodes" }) {
  const { t } = useText();
  const names =
    unit === "days"
      ? { migraine: t("insights.migraineDays"), other: t("insights.otherHeadacheDays") }
      : { migraine: t("labels.type.migraine"), other: t("insights.otherOrUnsure") };
  return (
    <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {(["migraine", "other"] as const).map((kind) => (
        <li key={kind} className="flex items-center gap-2">
          <span aria-hidden className="h-3 w-5 rounded-xs [print-color-adjust:exact]" style={FILL[kind]} />
          {names[kind]}
        </li>
      ))}
    </ul>
  );
}
