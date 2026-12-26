"use client";

import { useText } from "@/components/text-provider";
import {
  describeDuration, describeEnd, describeStart, describeWarning,
} from "@/features/episodes/domain/describe";
import { type Episode, IMPACTS, severityBand } from "@/features/episodes/domain/episode";
import { PainMap } from "@/features/insights/components/pain-map";
import { ReliefList } from "@/features/insights/components/relief-list";
import { MonthTable } from "@/features/insights/components/month-table";
import { ComparisonTable } from "@/features/insights/components/comparison-table";
import { DurationTable } from "@/features/insights/components/duration-card";
import { RecordedList } from "@/features/insights/components/recorded-list";
import { SeverityMonths, SeverityTable } from "@/features/insights/components/severity-card";
import { hasWarningAnswers, WarningList } from "@/features/insights/components/warning-list";
import { SideList } from "@/features/insights/components/where-card";
import {
  checkInFacts, episodeFacts, type Fact, medicationFacts, scaleFact, startDayNote,
} from "@/features/insights/domain/facts";
import { insightsFor } from "@/features/insights/domain/insights";
import type { DateRange } from "@/features/insights/domain/ranges";
import { durationFacts, leftOutText, monthName, rangeWithDays } from "@/features/insights/domain/words";
import { auraTypeLabel, locationLabel, qualityLabel } from "@/features/episodes/domain/details";
import { describePeriod, type Dose, type Effect } from "@/features/medications/domain/medication";
import { optionLabel, symptomLabel } from "@/features/options/domain/options";
import type { Records } from "@/features/records/data/records";
import { type LocalDate, localDateOf, localTimeOf, monthOf, startOfMonth } from "@/lib/dates";
import { describeTaken } from "@/features/medications/domain/doses";
import { byTime, isAfterEnd } from "@/features/episodes/domain/updates";
import type { Text } from "@/lib/i18n";
import { dosesIn, episodesFromBefore, episodesIn, reliefText } from "../domain/tables";

const EFFECT_ORDER: Effect[] = ["good", "some", "none"];

/** The report itself: the preview on screen, and all that is printed. */
export function ReportDocument({
  records,
  range,
  months,
  name = "",
  today,
  includeNotes,
  includeEpisodes,
  warnings,
}: {
  records: Records;
  range: DateRange;
  /** null for own dates. */
  months: number | null;
  /** Typed on the page for this copy, and never saved. */
  name?: string;
  today: LocalDate;
  includeNotes: boolean;
  includeEpisodes: boolean;
  warnings: readonly string[];
}) {
  const text = useText();
  const { t } = text;
  const notRecorded = t("common.notRecorded");
  const { episodes, doses, customOptions, checkIns, medications } = records;
  // The same calculation as Insights, so that the two always agree.
  const insights = insightsFor({ episodes, doses, checkIns }, range, months, today);
  const { stats, medication, checkIn, firstRecord, comparison, severity, duration } = insights;
  const byMonth = insights.months.filter((m) => m.coverage !== "none");
  const leftOut = leftOutText(text, duration);
  const listed = episodesIn(episodes, range);
  // Their days are counted in this range, so they are shown too (D-70).
  const fromBefore = episodesFromBefore(episodes, range);
  const listedIds = new Set([...fromBefore, ...listed].map((e) => e.id));
  const unlinked = dosesIn(doses, range).filter(
    (d) => !d.episodeId || !listedIds.has(d.episodeId),
  );
  /** A daily preventive is counted under Medication, and would bury the rest here. */
  const otherDoses = unlinked.filter(
    (d) => d.category !== "preventive" || (includeNotes && (d.notes || d.sideEffects)),
  );
  /** From the person's list, as preventives are seldom logged each day. */
  const preventives = medications.filter(
    (m) =>
      m.category === "preventive" &&
      (!m.startedOn || m.startedOn <= range.to) &&
      (m.stoppedOn ? m.stoppedOn >= range.from : !m.archived),
  );
  const symptomNames = (e: Episode) =>
    e.symptomIds.map((id) => symptomLabel(text, id, customOptions)).join(", ") || notRecorded;
  const names = (ids: readonly string[], label: (text: Text, id: string) => string) =>
    ids.map((id) => label(text, id)).join(", ");
  /** v1.1 details, only when recorded, so older episodes read as before. */
  const details = (e: Episode) =>
    [
      e.painLocationIds.length > 0 &&
        t("reports.locationLine", { value: names(e.painLocationIds, locationLabel) }),
      e.painQualityIds.length > 0 &&
        t("reports.painWas", { value: names(e.painQualityIds, qualityLabel) }),
      e.warning && t("reports.warningLine", { value: describeWarning(text, e) ?? "" }),
      e.aura &&
        t("reports.auraLine", {
          value: `${t(`labels.auraAnswer.${e.aura.present}`)}${
            e.aura.typeIds.length ? ` (${names(e.aura.typeIds, auraTypeLabel)})` : ""
          }`,
        }),
      e.triggerIds.length > 0 &&
        t("reports.triggersLine", {
          value: e.triggerIds
            .map((id) => optionLabel(text, "trigger", id, customOptions))
            .join(", "),
        }),
      e.reliefMethods.length > 0 &&
        t("reports.reliefLine", { value: reliefText(text, e, customOptions) }),
    ].filter((line): line is string => Boolean(line));
  /** "14:30", with the date once it is not the day the episode started. */
  const timeIn = (e: Episode, at: Date) => {
    const day = localDateOf(at, e.timeZone);
    const time = text.time(localTimeOf(at, e.timeZone));
    const when = day === e.startDate ? time : `${text.shortDate(day)}, ${time}`;
    return isAfterEnd(at, e) ? t("reports.afterEnd", { when }) : when;
  };
  const doseWhen = (d: Dose, e?: Episode) => {
    const when = describeTaken(text, d);
    const late =
      e && d.category !== "preventive" && isAfterEnd(d.takenAt, e, d.takenPrecision === "dateOnly");
    return t("reports.doseWhen", {
      when: late ? t("reports.afterEnd", { when }) : when,
      dose: doseText(text, d, includeNotes),
    });
  };
  /** Timed readings from the workspace (D-60), oldest first. */
  const painNoted = (e: Episode) => {
    const readings = e.updates.filter((u) => u.pain !== null).toSorted(byTime);
    return readings.length === 0
      ? null
      : t("reports.painNoted", {
          value: readings
            .map((u) => t("reports.painAt", { pain: u.pain ?? 0, time: timeIn(e, u.at) }))
            .join(", "),
        });
  };
  const periodOf = (ids: readonly string[]) => {
    const found = ids.length === 1 && medications.find((m) => m.id === ids[0]);
    return found ? describePeriod(text, found) : null;
  };

  const episodeItem = (e: Episode) => {
    const taken = doses.filter((d) => d.episodeId === e.id).toReversed();
    return (
      <li key={e.id} className="border-t border-border py-2">
        <h3 className="font-medium">
          {describeStart(text, e)}: {t(`labels.type.${e.type}`)}
        </h3>
        <p>
          {t("reports.episodeLine", {
            severity: severityText(text, e.painPeak),
            end: endText(text, e),
            impact: e.impact ? t(`labels.impact.${e.impact}`) : notRecorded,
          })}
        </p>
        <p className="break-words">
          {t("reports.symptomsLine", { value: symptomNames(e) })}
        </p>
        {painNoted(e) && <p className="break-words">{painNoted(e)}</p>}
        {details(e).map((line) => (
          <p key={line} className="break-words">
            {line}
          </p>
        ))}
        {taken.length > 0 && (
          <p className="break-words">
            {t("reports.medicationLine", {
              value: taken
                .map((d) =>
                  doseWhen(d, e),
                )
                .join("; "),
            })}
          </p>
        )}
        {includeNotes && e.notes && <Notes text={e.notes} />}
        {includeNotes &&
          e.updates.toSorted(byTime).map(
            (u) =>
              u.note && (
                <p key={u.id} className="break-words whitespace-pre-wrap">
                  {t("reports.noteAt", { time: timeIn(e, u.at), text: u.note })}
                </p>
              ),
          )}
        {includeNotes &&
          taken.map(
            (d) => d.notes && <Notes key={d.id} about={d.medicationName} text={d.notes} />,
          )}
      </li>
    );
  };

  return (
    <article aria-label={t("reports.preview")} className="report grid grid-cols-1 gap-6 rounded-card border border-border bg-surface p-4 print:border-0 sm:p-6 [&_h2]:text-lg [&_h2]:font-semibold">
      <header>
        <h2>{t("reports.heading")}</h2>
        {name && <p className="font-medium break-words">{t("reports.nameLine", { name })}</p>}
        <p className="font-medium">{rangeWithDays(text, range)}</p>
        <p className="text-sm text-text-muted">
          {t("reports.created", { date: text.date(today) })}
        </p>
        <p className="mt-2">{t("reports.explanation")}</p>
        <p className="mt-2 font-medium">
          {t("reports.notDiagnosis")} {t("reports.discuss")}
        </p>
        {warnings.map((warning) => (
          <p key={warning} className="mt-2 border-l-2 border-control pl-3">
            {warning}
          </p>
        ))}
      </header>

      <section>
        <h2>{t("reports.summary")}</h2>
        <FactTable
          facts={[
            ...episodeFacts(text, stats),
            ...durationFacts(text, duration),
            ...medicationFacts(text, medication),
          ]}
        />
        <p className="mt-2 text-sm text-text-muted">{startDayNote(text, stats)}</p>
      </section>

      <section className="keep-together">
        <h2>{t("reports.completeness")}</h2>
        <p className="mb-2 text-sm text-text-muted">{t("reports.completenessNote")}</p>
        <RecordedList insights={insights} />
      </section>

      <section className="keep-together">
        <h2>{t("insights.comparison.title")}</h2>
        <ComparisonTable comparison={comparison} months={months} firstRecord={firstRecord} />
      </section>

      <section>
        <h2>{t("reports.byMonth")}</h2>
        <MonthTable months={byMonth} />
        {firstRecord && startOfMonth(monthOf(firstRecord)) > range.from && (
          <p className="mt-2 text-sm text-text-muted">
            {t("reports.firstRecord", { date: text.date(firstRecord) })}
          </p>
        )}
      </section>

      {severity.count > 0 && (
        <section className="keep-together">
          <h2>{t("reports.severityTitle")}</h2>
          <p className="mb-1 text-sm text-text-muted">{t("insights.pain.basis")}</p>
          <SeverityTable severity={severity} />
          {severity.months.length > 1 && (
            <div className="mt-3">
              <SeverityMonths severity={severity} />
            </div>
          )}
        </section>
      )}

      <section className="keep-together">
        <h2>{t("reports.durationTitle")}</h2>
        {duration.count === 0 ? (
          <p>
            {t("insights.duration.empty")} {leftOut}
          </p>
        ) : (
          <>
            <DurationTable duration={duration} />
            {leftOut && <p className="mt-1 text-sm text-text-muted">{leftOut}</p>}
          </>
        )}
      </section>

      <section className="keep-together">
        <h2>{t("episode.symptoms")}</h2>
        {stats.symptoms.answered === 0 ? (
          <p>{notRecorded}</p>
        ) : (
          <>
            <p className="text-sm text-text-muted">
              {t("insights.symptomsNote", {
                count: stats.symptoms.answered,
                total: stats.episodes,
              })}
            </p>
            <Tally
              items={stats.symptoms.items.map(({ id, count: uses }) => ({
                name: symptomLabel(text, id, customOptions),
                value: t("common.outOf", { count: uses, total: stats.symptoms.answered }),
              }))}
            />
          </>
        )}
      </section>

      {stats.locations.answered > 0 && (
        <section className="keep-together">
          <h2>{t("episode.location")}</h2>
          <p className="text-sm text-text-muted">
            {t("reports.locationNote", { count: stats.locations.answered, total: stats.episodes })}
          </p>
          <PainMap tally={stats.locations} />
          <Tally
            items={stats.locations.items.map(({ id, count: uses }) => ({
              name: locationLabel(text, id),
              value: t("common.outOf", { count: uses, total: stats.locations.answered }),
            }))}
          />
          <SideList sides={insights.sides} total={stats.locations.answered} />
        </section>
      )}

      {hasWarningAnswers(stats.warnings) && (
        <section className="keep-together">
          <h2>{t("episode.warning")}</h2>
          <WarningList warnings={stats.warnings} bars={false} />
        </section>
      )}

      {stats.triggers.answered > 0 && (
        <section className="keep-together">
          <h2>{t("episode.triggers")}</h2>
          <p className="text-sm text-text-muted">
            {t("reports.triggersNote", { count: stats.triggers.answered, total: stats.episodes })}
          </p>
          <Tally
            items={stats.triggers.items.map(({ id, count: uses }) => ({
              name: optionLabel(text, "trigger", id, customOptions),
              value: t("common.outOf", { count: uses, total: stats.triggers.answered }),
            }))}
          />
        </section>
      )}

      <section className="keep-together">
        <h2>{t("reports.dailyActivity")}</h2>
        <Tally
          items={[
            ...IMPACTS.map((impact) => ({
              name: t(`labels.impact.${impact}`),
              value: t("units.episodes", { count: stats.impact[impact] }),
            })),
            {
              name: notRecorded,
              value: t("units.episodes", { count: stats.impact.notRecorded }),
            },
          ]}
        />
      </section>

      <section>
        <h2>{t("episode.medication")}</h2>
        {medication.doses === 0 ? (
          <p>{t("facts.noDoses")}</p>
        ) : (
          <>
            <p className="text-sm text-text-muted">
              {t("reports.medicationNote")}. {t("insights.medicines.dayNote")}
            </p>
            <ul className="mt-1 grid gap-2">
              {medication.medications.map((m) => (
                <li key={m.name}>
                  <span className="block break-words">
                    <span className="font-medium">{m.name}</span> (
                    {m.categories.map((c) => t(`labels.category.${c}`)).join(", ")}):{" "}
                    {t("units.dosesOnDays", { doses: m.doses, days: m.days })}
                    {periodOf(m.medicationIds) && `. ${periodOf(m.medicationIds)}`}
                    {m.amounts.length > 0 &&
                      `. ${t("insights.medicines.amounts", { amounts: m.amounts.join(", ") })}`}
                  </span>
                  <span className="block">
                    {[
                      ...EFFECT_ORDER.map((e) =>
                        t("insights.answerCount", {
                          answer: t(`labels.effect.${e}`),
                          count: m.effects[e],
                        }),
                      ),
                      t("reports.notRecordedCount", { count: m.effects.notRecorded }),
                    ].join(", ")}
                  </span>
                </li>
              ))}
            </ul>
            {insights.medicationMonths.length > 1 && (
              <p className="mt-2">
                {t("facts.acuteByMonth")}:{" "}
                {insights.medicationMonths
                  .map((m) =>
                    t("common.labelled", {
                      label: monthName(text, m.month),
                      value: t("units.dosesOnDays", { doses: m.doses, days: m.days }),
                    }),
                  )
                  .join("; ")}
              </p>
            )}
          </>
        )}
      </section>

      {preventives.length > 0 && (
        <section className="keep-together">
          <h2>{t("reports.preventives")}</h2>
          <p className="text-sm text-text-muted">{t("reports.preventivesNote")}</p>
          <ul className="mt-1 grid gap-1">
            {preventives.map((m) => (
              <li key={m.id} className="break-words">
                <span className="font-medium">{m.name}</span>
                {[m.usualDose, describePeriod(text, m) ?? t("reports.periodNotRecorded")]
                  .filter(Boolean)
                  .map((part) => `. ${part}`)
                  .join("")}
              </li>
            ))}
          </ul>
        </section>
      )}

      {stats.relief.answered > 0 && (
        <section className="keep-together">
          <h2>{t("episode.relief")}</h2>
          <p className="text-sm text-text-muted">
            {t("reports.reliefNote", { count: stats.relief.answered, total: stats.episodes })}
          </p>
          <ReliefList relief={stats.relief} customOptions={customOptions} />
        </section>
      )}

      {checkIn.days > 0 && (
        <section className="keep-together">
          <h2>{t("insights.checkIns")}</h2>
          <FactTable
            facts={[
              ...checkInFacts(text, checkIn),
              ...checkIn.custom.map(({ id, summary }) =>
                scaleFact(text, optionLabel(text, "check_in_factor", id, customOptions), summary),
              ),
            ]}
          />
          <p className="mt-2 text-sm text-text-muted">
            {t("reports.scoresNote")}
          </p>
        </section>
      )}

      {includeEpisodes ? (
      <>
      {fromBefore.length > 0 && (
        <section>
          <h2>{t("reports.fromBefore")}</h2>
          <p className="text-sm text-text-muted">{t("reports.fromBeforeNote")}</p>
          <ol>{fromBefore.map(episodeItem)}</ol>
        </section>
      )}

      <section>
        <h2>{t("reports.episodes")}</h2>
        {listed.length === 0 && <p>{t("reports.noneStarted")}</p>}
        <ol>
          {listed.map(episodeItem)}
        </ol>
      </section>

      {unlinked.length > 0 && (
        <section>
          <h2>{t("reports.otherDoses")}</h2>
          <p className="text-sm text-text-muted">{t("reports.otherDosesNote")}</p>
          <ol>
            {otherDoses.map((d) => (
              <li key={d.id} className="border-t border-border py-1 break-words">
                {doseWhen(d)}
                {includeNotes && d.notes && <Notes text={d.notes} />}
              </li>
            ))}
          </ol>
          {unlinked.length > otherDoses.length && (
            <p className="mt-1 text-sm text-text-muted">
              {t("reports.preventiveDosesLeftOut", { count: unlinked.length - otherDoses.length })}
            </p>
          )}
        </section>
      )}
      </>
      ) : (
        <p className="text-sm text-text-muted">{t("reports.episodesLeftOut")}</p>
      )}
      {!includeNotes && <p className="text-sm text-text-muted">{t("reports.notesLeftOut")}</p>}
    </article>
  );
}

function severityText({ t }: Text, value: number | null) {
  if (value === null) return t("common.notRecorded");
  const word = value === 0 ? t("reports.noPain") : t(`labels.severity.${severityBand(value)}`);
  return t("reports.severityOf", { value, word });
}

function endText(text: Text, e: Episode) {
  if (e.status === "ongoing") return text.t("episode.ongoing");
  if (!e.endDate) return text.t("common.notRecorded");
  const end = describeEnd(text, e);
  const duration = describeDuration(text, e);
  return duration ? text.t("reports.endAfter", { end, duration }) : end;
}

function doseText({ t }: Text, d: Dose, includeNotes: boolean) {
  const helped = t("reports.doseHelped", {
    dose: `${d.medicationName}${d.dose ? ` ${d.dose}` : ""}`,
    answer: d.effect ? t(`labels.effect.${d.effect}`) : t("reports.helpedNotRecorded"),
  });
  return includeNotes && d.sideEffects ? t("reports.doseSideEffects", { dose: helped, text: d.sideEffects }) : helped;
}

function Notes({ about, text }: { about?: string; text: string }) {
  const { t } = useText();
  return (
    <p className="break-words whitespace-pre-wrap">
      {about ? t("reports.notesOn", { name: about, text }) : t("reports.notesLine", { text })}
    </p>
  );
}

function FactTable({ facts }: { facts: readonly Fact[] }) {
  const { t } = useText();
  return (
    <table className="w-full">
      <caption className="sr-only">{t("reports.summaryFigures")}</caption>
      <tbody>
        {facts.map(({ name, value, basis }) => (
          <tr key={name} className="border-b border-border align-top">
            <th scope="row" className="py-1.5 pr-3 text-left font-normal">
              {name}
            </th>
            <td className="w-1/2 py-1.5">
              {value !== null && <span className="font-semibold">{value}</span>}{" "}
              {basis && <span className="text-sm text-text-muted">{basis}</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Tally({ items }: { items: readonly { name: string; value: string }[] }) {
  return (
    <ul className="mt-1 max-w-md">
      {items.map(({ name, value }) => (
        <li key={name} className="flex justify-between gap-4 py-0.5">
          <span className="min-w-0 break-words">{name}</span>
          <span className="shrink-0 tabular-nums">{value}</span>
        </li>
      ))}
    </ul>
  );
}
