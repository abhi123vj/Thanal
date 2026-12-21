"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { Page } from "@/components/page";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { describePeriod, EFFECT_LABELS, type Effect } from "@/features/medications/domain/medication";
import { optionLabel, symptomLabel } from "@/features/options/domain/options";
import { useRecords } from "@/features/records/components/records-provider";
import { formatDate, monthOf, startOfMonth } from "@/lib/dates";
import {
  checkInFacts, count, episodeFacts, type Fact, medicationFacts, scaleFact, startDayNote,
} from "../domain/facts";
import {
  DEFAULT_MONTHS, formatRange, lastMonths, monthsLabel, RANGE_MONTHS, type RangeMonths,
} from "../domain/ranges";
import {
  checkInStats, episodeStats, firstRecordDate, medicationStats, monthlyStats, type Tally,
} from "../domain/stats";
import { MonthTable } from "./month-table";
import { useToday } from "./use-today";

// The only place that loads the chart library, and only when it is shown.
const MonthChart = dynamic(() => import("./month-chart").then((m) => m.MonthChart), {
  ssr: false,
  loading: () => <p className="text-text-muted">Loading the chart</p>,
});

export function InsightsView() {
  const { episodes, doses, medications, checkIns, customOptions, isComplete } = useRecords();
  const [months, setMonths] = useState<RangeMonths>(DEFAULT_MONTHS);
  const today = useToday();
  const range = lastMonths(months, today);
  const stats = episodeStats(episodes, range, checkIns);
  const medication = medicationStats(doses, range);
  const checkIn = checkInStats(checkIns, episodes, range);
  const firstRecord = firstRecordDate(episodes, doses, checkIns);
  const byMonth = monthlyStats(episodes, range, today, firstRecord, checkIns);
  const nothing = stats.headacheDays === 0 && medication.doses === 0 && checkIn.days === 0;
  /** MED-8, when the doses are all of one medication in the list. */
  const periodOf = (ids: readonly string[]) => {
    const found = ids.length === 1 && medications.find((m) => m.id === ids[0]);
    return found ? describePeriod(found) : null;
  };

  return (
    <Page title="Insights" wide>
      <div role="group" aria-label="Range" className="flex flex-wrap gap-2">
        {RANGE_MONTHS.map((option) => (
          <Chip key={option} pressed={option === months} onClick={() => setMonths(option)}>
            {monthsLabel(option)}
          </Chip>
        ))}
      </div>
      <p className="mt-3" aria-live="polite">
        {formatRange(range)}, this month so far
      </p>
      {!isComplete && (
        <p className="mt-1 text-sm text-text-muted">
          Some records may not have reached this device yet, so these figures may be incomplete.
        </p>
      )}

      {nothing ? (
        <Card className="mt-4">
          {firstRecord ? (
            <p>Nothing recorded in this range. Choose a longer one to see earlier records.</p>
          ) : (
            <>
              <p>Nothing recorded yet. Figures appear here after your first record.</p>
              <Link
                href="/home"
                className="mt-1 inline-flex min-h-11 items-center text-primary underline"
              >
                Go to Home
              </Link>
            </>
          )}
        </Card>
      ) : (
        <div className="mt-4 grid gap-6">
          <section aria-labelledby="episodes">
            <h2 id="episodes" className="mb-2 text-lg font-semibold">
              Episodes
            </h2>
            <FactCards facts={episodeFacts(stats)} />
            <p className="mt-2 text-sm text-text-muted">{startDayNote(stats.startDayOnly)}</p>
          </section>

          <Card aria-labelledby="by-month">
            <h2 id="by-month" className="mb-2 text-lg font-semibold">
              Days by month
            </h2>
            {firstRecord && startOfMonth(monthOf(firstRecord)) > range.from && (
              <p className="mb-2 text-sm text-text-muted">
                Your first record is from {formatDate(firstRecord)}. Months before that have no
                data, which does not mean there were no headaches.
              </p>
            )}
            <div className="grid gap-6 md:grid-cols-2">
              <MonthChart months={byMonth} />
              <MonthTable months={byMonth} />
            </div>
          </Card>

          <Card aria-labelledby="symptoms">
            <h2 id="symptoms" className="text-lg font-semibold">
              Symptoms
            </h2>
            {stats.symptoms.answered === 0 ? (
              <p className="mt-1 text-text-muted">No symptoms recorded in this range.</p>
            ) : (
              <>
                <p className="text-sm text-text-muted">
                  From the {count(stats.symptoms.answered, "episode")} with symptoms recorded, out
                  of {stats.episodes}
                </p>
                <ul className="mt-2">
                  {stats.symptoms.items.map((item) => (
                    <li key={item.id} className="flex justify-between gap-4 py-1">
                      <span className="min-w-0 break-words">
                        {symptomLabel(item.id, customOptions)}
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {item.count} of {stats.symptoms.answered}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>

          {stats.triggers.answered > 0 && (
            <Card aria-labelledby="triggers">
              <h2 id="triggers" className="text-lg font-semibold">
                Possible triggers
              </h2>
              <p className="text-sm text-text-muted">
                How often each was recorded alongside an episode. This shows what you noticed
                beforehand, not what caused an attack.
              </p>
              <TallyList
                tally={stats.triggers}
                label={(id) => optionLabel("trigger", id, customOptions)}
              />
            </Card>
          )}

          <section aria-labelledby="medication">
            <h2 id="medication" className="mb-2 text-lg font-semibold">
              Medication
            </h2>
            {medication.doses === 0 ? (
              <p className="text-text-muted">No medication recorded in this range.</p>
            ) : (
              <>
                <FactCards facts={medicationFacts(medication)} />
                <Card className="mt-2">
                  <ul className="grid gap-3">
                    {medication.medications.map((m) => (
                      <li key={m.name}>
                        <span className="block font-medium break-words">{m.name}</span>
                        <span className="block">
                          {count(m.doses, "dose")} on {count(m.days, "day")}
                        </span>
                        {periodOf(m.medicationIds) && (
                          <span className="block text-sm text-text-muted">
                            {periodOf(m.medicationIds)}
                          </span>
                        )}
                        <span className="block text-sm">
                          Did it help? {effectsText(m.effects)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>
                <p className="mt-2 text-sm text-text-muted">
                  Your own answers to &ldquo;Did it help?&rdquo;, counted by dose. Listed by name,
                  not by how well they worked.
                </p>
              </>
            )}
          </section>

          {checkIn.days > 0 && (
            <section aria-labelledby="check-ins">
              <h2 id="check-ins" className="mb-2 text-lg font-semibold">
                Daily check-ins
              </h2>
              <FactCards
                facts={[
                  ...checkInFacts(checkIn),
                  ...checkIn.custom.map(({ id, summary }) =>
                    scaleFact(optionLabel("check_in_factor", id, customOptions), summary),
                  ),
                ]}
              />
            </section>
          )}
        </div>
      )}
      <Link
        href="/reports"
        className="mt-4 inline-flex min-h-11 items-center text-primary underline"
      >
        Create a report or export
      </Link>
    </Page>
  );
}

const EFFECT_ORDER: Effect[] = ["good", "some", "none"];

/** MED-9: counts of the user's own answers, with the doses that have none. */
const effectsText = (effects: Record<Effect | "notRecorded", number>) =>
  [
    ...EFFECT_ORDER.map((e) => `${EFFECT_LABELS[e]} ${effects[e]}`),
    `no answer ${effects.notRecorded}`,
  ].join(", ");

function TallyList({ tally, label }: { tally: Tally; label: (id: string) => string }) {
  return (
    <>
      <p className="mt-1 text-sm text-text-muted">
        From the {count(tally.answered, "episode")} with any recorded
      </p>
      <ul className="mt-2">
        {tally.items.map((item) => (
          <li key={item.id} className="flex justify-between gap-4 py-1">
            <span className="min-w-0 break-words">{label(item.id)}</span>
            <span className="shrink-0 tabular-nums">
              {item.count} of {tally.answered}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

function FactCards({ facts }: { facts: readonly Fact[] }) {
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {facts.map(({ name, value, basis }) => (
        <div key={name} className="rounded-xl bg-surface p-3">
          <dt className="text-sm">{name}</dt>
          {value !== null && <dd className="text-2xl font-semibold">{value}</dd>}
          {basis && <dd className="text-sm text-text-muted">{basis}</dd>}
        </div>
      ))}
    </dl>
  );
}
