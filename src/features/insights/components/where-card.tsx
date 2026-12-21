"use client";

import { MapPin } from "lucide-react";
import { useState } from "react";
import { useText } from "@/components/text-provider";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { SectionHeading } from "@/components/ui/section-heading";
import { locationLabel } from "@/features/episodes/domain/details";
import { countIn, type Sides } from "../domain/breakdown";
import type { Insights } from "../domain/insights";
import { PainMap } from "./pain-map";
import { useShare } from "./tally-bars";

export function WhereCard({ insights: { locations, sides, stats } }: { insights: Insights }) {
  const text = useText();
  const { t } = text;
  const share = useShare();
  const [chosen, setChosen] = useState<string | null>(null);
  const { all } = locations;
  const choose = (id: string) => setChosen((now) => (now === id ? null : id));
  return (
    <Card aria-labelledby="locations">
      <SectionHeading id="locations" title={t("insights.whereItHurt")} icon={MapPin} />
      {all.answered === 0 ? (
        <p className="text-text-muted">{t("insights.where.empty")}</p>
      ) : (
        <>
          <p className="mb-4 text-sm text-text-muted">
            {t("insights.whereNote", { count: all.answered, total: stats.episodes })}
          </p>
          <div className="grid items-start gap-6 md:grid-cols-2 lg:gap-10">
            <div>
              <PainMap
                tally={all}
                selected={chosen}
                onSelect={(id) => {
                  if (countIn(all, id) > 0) choose(id);
                }}
              />
              <p className="mt-3 text-sm text-text-muted">
                {t("insights.where.unmarked")}
                {countIn(all, "whole_head") > 0 && ` ${t("insights.where.whole")}`}
              </p>
            </div>
            <div>
              <p className="text-sm text-text-muted">{t("insights.where.hint")}</p>
              <ul className="-mx-3 mt-1">
                {all.items.map(({ id, count }) => (
                  <li key={id}>
                    <button
                      type="button"
                      aria-pressed={id === chosen}
                      onClick={() => choose(id)}
                      className={`block min-h-12 w-full rounded-xl border px-3 py-2 text-left outline-none transition-colors duration-150 hover:bg-primary-soft focus-visible:ring-[3px] focus-visible:ring-ring ${id === chosen ? "border-primary-strong bg-primary-soft" : "border-transparent"}`}
                    >
                      <span className="flex justify-between gap-4">
                        <span className="min-w-0 break-words">{locationLabel(text, id)}</span>
                        <span className="shrink-0 tabular-nums">{share(count, all.answered)}</span>
                      </span>
                      <Progress aria-hidden className="mt-1" value={(count / all.answered) * 100} />
                      {id === chosen && (
                        <span className="mt-1.5 block text-sm">
                          {t("insights.where.split", {
                            migraine: countIn(locations.migraine, id),
                            other: countIn(locations.other, id),
                          })}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
              <SideList sides={sides} total={all.answered} />
            </div>
          </div>
        </>
      )}
    </Card>
  );
}

/** Left, right or both, by episode. Also used in the report. */
export function SideList({ sides, total }: { sides: Sides; total: number }) {
  const { t } = useText();
  return (
    <div className="mt-4 text-sm">
      <h3 className="font-medium">{t("insights.where.side")}</h3>
      <dl className="grid gap-x-6 sm:grid-cols-2">
        {(["left", "right", "both", "middle"] as const).map((side) => (
          <div key={side} className="flex justify-between gap-4 border-b border-border py-1.5">
            <dt>{t(`insights.where.sides.${side}`)}</dt>
            <dd className="tabular-nums">
              {t("common.outOf", { count: sides[side], total })}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
