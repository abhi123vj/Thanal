"use client";

import Link from "next/link";
import { useText } from "@/components/text-provider";
import { Card } from "@/components/ui/card";
import type { Checks } from "../domain/checks";

/** Enough to start with. The rest follow once these are done. */
const SHOWN = 5;
const LINK =
  "inline-flex min-h-11 items-center text-primary-strong underline outline-none focus-visible:ring-[3px] focus-visible:ring-ring";

/** An offer, not a list of faults: the report can be shared as it is. */
export function CheckBeforeSharing({ checks }: { checks: Checks }) {
  const { t, shortDate } = useText();
  if (checks.episodes.length === 0 && checks.medications.length === 0) return null;
  return (
    <Card aria-labelledby="checks" className="bg-info">
      <h2 id="checks" className="font-semibold">
        {t("reports.checks.title")}
      </h2>
      <p className="text-sm">{t("reports.checks.note")}</p>
      <ul className="mt-2 grid gap-2">
        {checks.episodes.map(({ check, episodes }) => (
          <li key={check}>
            {t(`reports.checks.${check}`, { count: episodes.length })}
            <span className="flex flex-wrap gap-x-4">
              {episodes.slice(0, SHOWN).map((e) => (
                <Link key={e.id} href={`/episodes/${e.id}`} className={LINK}>
                  {shortDate(e.startDate)}
                </Link>
              ))}
              {episodes.length > SHOWN && (
                <span className="self-center text-sm">
                  {t("units.more", { count: episodes.length - SHOWN })}
                </span>
              )}
            </span>
          </li>
        ))}
        {checks.medications.map((name) => (
          <li key={name} className="break-words">
            {t("reports.checks.categories", { name })}
            <Link href="/settings/medications" className={`${LINK} flex`}>
              {t("medication.title")}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
