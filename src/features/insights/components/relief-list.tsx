"use client";

import { useText } from "@/components/text-provider";
import type { Helped } from "@/features/episodes/domain/details";
import { type CustomOption, optionLabel } from "@/features/options/domain/options";
import type { ReliefStats } from "../domain/stats";

const ORDER: Helped[] = ["yes", "some", "no"];

/** By name, so the order says nothing about which one helped. */
export function ReliefList({
  relief,
  customOptions,
}: {
  relief: ReliefStats;
  customOptions: readonly CustomOption[];
}) {
  const text = useText();
  const { t } = text;
  const items = relief.items
    .map((item) => ({ ...item, name: optionLabel(text, "relief", item.id, customOptions) }))
    .toSorted((a, b) => a.name.localeCompare(b.name, text.locale));
  return (
    <ul className="mt-2 grid gap-3">
      {items.map(({ id, name, count: uses, helped }) => (
        <li key={id}>
          <span className="block break-words">
            <span className="font-medium">{name}</span>: {t("units.episodes", { count: uses })}
          </span>
          <span className="block text-sm">
            {t("insights.helpedCounts", {
              counts: [
                ...ORDER.map((h) =>
                  t("insights.answerCount", { answer: t(`labels.helped.${h}`), count: helped[h] }),
                ),
                t("insights.noAnswer", { count: helped.notRecorded }),
              ].join(", "),
            })}
          </span>
        </li>
      ))}
    </ul>
  );
}
