"use client";

import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { useText } from "@/components/text-provider";
import { type Change, changeOf, type Measure } from "../domain/comparison";
import { episodeFacts, startDayNote } from "../domain/facts";
import type { Insights } from "../domain/insights";
import { formatRange } from "../domain/ranges";
import { changeText } from "../domain/words";
import { FactList } from "./fact-list";

/** The direction only. Its colour is the same either way: it is not ours to judge. */
export function ChangeMark({ change }: { change: Change | undefined }) {
  const text = useText();
  const words = change && changeText(text, change);
  if (!words) return null;
  const Icon = !change.difference ? Minus : change.difference > 0 ? ArrowUp : ArrowDown;
  return (
    <span className="inline-flex items-start gap-1 text-sm">
      <Icon aria-hidden className="mt-[0.2em] size-4 shrink-0 text-text-muted" />
      {words}
    </span>
  );
}

/** Three figures that matter most, then four quieter ones. */
export function Overview({ insights: { stats, medication, comparison } }: { insights: Insights }) {
  const text = useText();
  const { t } = text;
  const [migraine, headache, episodes, ...rest] = episodeFacts(text, stats);
  const primary: { measure: Measure; fact: typeof migraine; note: string }[] = [
    { measure: "migraineDays", fact: migraine, note: t("insights.overview.migraineNote") },
    {
      measure: "headacheDays",
      fact: headache,
      note: t("insights.overview.headacheNote", {
        migraine: stats.migraineDays,
        other: stats.headacheDays - stats.migraineDays,
      }),
    },
    { measure: "episodes", fact: episodes, note: t("insights.overview.episodesNote") },
  ];
  return (
    <section aria-labelledby="overview" className="rounded-card bg-sunk p-4 sm:p-6">
      <h2 id="overview" className="sr-only">
        {t("insights.overview.title")}
      </h2>
      <dl className="grid gap-5 sm:grid-cols-3 sm:gap-8">
        {primary.map(({ measure, fact, note }) =>
          fact ? (
            <div
              key={measure}
              className="grid grid-cols-[3.75rem_1fr] gap-x-3 sm:block sm:border-t sm:border-control/40 sm:pt-3"
            >
              <dd className="row-span-3 font-display text-[2.75rem] leading-none tabular-nums sm:text-[3.5rem]">
                {fact.value}
              </dd>
              <dt className="font-medium sm:mt-2">{fact.name}</dt>
              <dd className="text-sm text-text-muted">
                {note}
                {fact.basis && <span className="block">{fact.basis}</span>}
              </dd>
              <dd className="sm:mt-1">
                <ChangeMark change={changeOf(comparison, measure)} />
              </dd>
            </div>
          ) : null,
        )}
      </dl>
      <div className="mt-6 border-t border-control/40 pt-4">
        <FactList
          facts={[
            ...rest,
            {
              name: t("facts.medicationDays"),
              value: medication.doses === 0 ? null : text.number(medication.categories.acute.days),
              basis:
                medication.doses === 0
                  ? t("insights.overview.noMedication")
                  : t("units.doses", { count: medication.categories.acute.doses }),
            },
          ]}
        />
      </div>
      <p className="mt-4 text-sm text-text-muted">
        {comparison.status === "ready" &&
          `${t("insights.overview.compared", { range: formatRange(text, comparison.previous) })} `}
        {startDayNote(text, stats)}
      </p>
    </section>
  );
}
