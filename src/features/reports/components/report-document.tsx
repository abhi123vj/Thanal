"use client";

import { useText } from "@/components/text-provider";
import {
  describeDuration, describeEnd, describeStart,
} from "@/features/episodes/domain/describe";
import { type Episode, IMPACTS, severityBand } from "@/features/episodes/domain/episode";
import { PainMap } from "@/features/insights/components/pain-map";
import { ReliefList } from "@/features/insights/components/relief-list";
import { MonthTable } from "@/features/insights/components/month-table";
import {
  checkInFacts, episodeFacts, type Fact, medicationFacts, scaleFact, startDayNote,
} from "@/features/insights/domain/facts";
import { type DateRange, formatRange, previousRange } from "@/features/insights/domain/ranges";
import {
  checkInStats, type EpisodeStats, episodeStats, firstRecordDate, medicationStats, monthlyStats,
} from "@/features/insights/domain/stats";
import { auraTypeLabel, locationLabel, qualityLabel } from "@/features/episodes/domain/details";
import { describePeriod, type Dose, type Effect } from "@/features/medications/domain/medication";
import { optionLabel, symptomLabel } from "@/features/options/domain/options";
import type { Records } from "@/features/records/data/records";
import { type LocalDate, localTimeOf, monthOf, startOfMonth } from "@/lib/dates";
import type { Text } from "@/lib/i18n";
import { dosesIn, episodesIn, reliefText } from "../domain/tables";

const EFFECT_ORDER: Effect[] = ["good", "some", "none"];

/** The report itself: the preview on screen, and all that is printed. */
export function ReportDocument({
  records,
  range,
  today,
  includeNotes,
  warnings,
}: {
  records: Records;
  range: DateRange;
  today: LocalDate;
  includeNotes: boolean;
  warnings: readonly string[];
}) {
  const text = useText();
  const { t } = text;
  const notRecorded = t("common.notRecorded");
  const { episodes, doses, customOptions, checkIns, medications } = records;
  const stats = episodeStats(episodes, range, checkIns);
  const medication = medicationStats(doses, range);
  const checkIn = checkInStats(checkIns, episodes, range);
  const firstRecord = firstRecordDate(episodes, doses, checkIns);
  const before = previousRange(range);
  // Before the first record there is nothing to compare with, which is not zero.
  const comparable = firstRecord !== null && firstRecord <= before.to;
  const previous = episodeStats(episodes, before, checkIns);
  const months = monthlyStats(episodes, range, today, firstRecord, checkIns).filter(
    (m) => m.coverage !== "none",
  );
  const listed = episodesIn(episodes, range);
  const listedIds = new Set(listed.map((e) => e.id));
  const takenDoses = dosesIn(doses, range);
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
  const periodOf = (ids: readonly string[]) => {
    const found = ids.length === 1 && medications.find((m) => m.id === ids[0]);
    return found ? describePeriod(text, found) : null;
  };

  return (
    <article aria-label={t("reports.preview")} className="report grid gap-6 rounded-card border border-border bg-surface p-4 print:border-0 sm:p-6 [&_h2]:text-lg [&_h2]:font-semibold">
      <header>
        <h2>{t("reports.heading")}</h2>
        <p className="font-medium">{formatRange(text, range)}</p>
        <p className="text-sm text-text-muted">
          {t("reports.created", { date: text.date(today) })}
        </p>
        <p className="mt-2">{t("reports.explanation")}</p>
        <p className="mt-2 font-medium">{t("reports.discuss")}</p>
        {warnings.map((warning) => (
          <p key={warning} className="mt-2 border-l-2 border-control pl-3">
            {warning}
          </p>
        ))}
      </header>

      <section>
        <h2>{t("reports.summary")}</h2>
        <FactTable facts={[...episodeFacts(text, stats), ...medicationFacts(text, medication)]} />
        <p className="mt-2 text-sm text-text-muted">{startDayNote(text, stats.startDayOnly)}</p>
      </section>

      <section className="keep-together">
        <h2>{t("reports.compared")}</h2>
        {comparable ? (
          <ComparisonTable current={stats} previous={previous} before={before} range={range} />
        ) : (
          <p>{t("reports.nothingBefore", { date: text.date(range.from) })}</p>
        )}
      </section>

      <section>
        <h2>{t("reports.byMonth")}</h2>
        <MonthTable months={months} />
        {firstRecord && startOfMonth(monthOf(firstRecord)) > range.from && (
          <p className="mt-2 text-sm text-text-muted">
            {t("reports.firstRecord", { date: text.date(firstRecord) })}
          </p>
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
          <p>{t("reports.nothingInRange")}</p>
        ) : (
          <>
            <p className="text-sm text-text-muted">
              {t("reports.medicationNote")}
            </p>
            <ul className="mt-1 grid gap-2">
              {medication.medications.map((m) => (
                <li key={m.name}>
                  <span className="block break-words">
                    <span className="font-medium">{m.name}</span> (
                    {t(`labels.category.${m.category}`)}):{" "}
                    {t("units.dosesOnDays", { doses: m.doses, days: m.days })}
                    {periodOf(m.medicationIds) && `. ${periodOf(m.medicationIds)}`}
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
          </>
        )}
      </section>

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

      <section>
        <h2>{t("reports.episodes")}</h2>
        {listed.length === 0 && <p>{t("reports.noneStarted")}</p>}
        <ol>
          {listed.map((e) => {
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
                {details(e).map((line) => (
                  <p key={line} className="break-words">
                    {line}
                  </p>
                ))}
                {taken.length > 0 && (
                  <p className="break-words">
                    {t("reports.medicationLine", {
                      value: taken.map((d) => doseText(text, d)).join("; "),
                    })}
                  </p>
                )}
                {includeNotes && e.notes && <Notes text={e.notes} />}
                {includeNotes &&
                  taken.map(
                    (d) => d.notes && <Notes key={d.id} about={d.medicationName} text={d.notes} />,
                  )}
              </li>
            );
          })}
        </ol>
      </section>

      {takenDoses.some((d) => !d.episodeId || !listedIds.has(d.episodeId)) && (
        <section>
          <h2>{t("reports.otherDoses")}</h2>
          <p className="text-sm text-text-muted">{t("reports.otherDosesNote")}</p>
          <ol>
            {takenDoses
              .filter((d) => !d.episodeId || !listedIds.has(d.episodeId))
              .map((d) => (
                <li key={d.id} className="border-t border-border py-1 break-words">
                  {text.date(d.takenDate)}
                  {timeText(text, d)}: {doseText(text, d)}
                  {includeNotes && d.notes && <Notes text={d.notes} />}
                </li>
              ))}
          </ol>
        </section>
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

const timeText = (text: Text, d: Dose) =>
  d.takenPrecision === "dateOnly"
    ? ""
    : `, ${text.about(localTimeOf(d.takenAt, d.timeZone), d.takenPrecision === "approximate")}`;

function doseText({ t }: Text, d: Dose) {
  const helped = t("reports.doseHelped", {
    dose: `${d.medicationName}${d.dose ? ` ${d.dose}` : ""}`,
    answer: d.effect ? t(`labels.effect.${d.effect}`) : t("reports.helpedNotRecorded"),
  });
  return d.sideEffects ? t("reports.doseSideEffects", { dose: helped, text: d.sideEffects }) : helped;
}

/** REP-6. The same number of days, ending the day before the report starts. */
function ComparisonTable({
  current,
  previous,
  before,
  range,
}: {
  current: EpisodeStats;
  previous: EpisodeStats;
  before: DateRange;
  range: DateRange;
}) {
  const text = useText();
  const { t } = text;
  const severity = (s: EpisodeStats) =>
    s.severity.average === null
      ? t("common.notRecorded")
      : t("reports.averageOf", { value: s.severity.average.toFixed(1) });
  const rows = [
    { name: t("insights.episodes"), now: String(current.episodes), then: String(previous.episodes) },
    {
      name: t("insights.migraineDays"),
      now: String(current.migraineDays),
      then: String(previous.migraineDays),
    },
    {
      name: t("insights.headacheDays"),
      now: String(current.headacheDays),
      then: String(previous.headacheDays),
    },
    { name: t("facts.averageSeverity"), now: severity(current), then: severity(previous) },
  ];
  return (
    <table className="w-full">
      <caption className="sr-only">{t("reports.comparisonCaption")}</caption>
      <thead>
        <tr className="border-b border-border text-left align-bottom">
          <th scope="col" className="py-1.5 pr-3 font-normal">
            <span className="sr-only">{t("reports.figure")}</span>
          </th>
          <th scope="col" className="py-1.5 pr-3 font-medium">
            {formatRange(text, range)}
          </th>
          <th scope="col" className="py-1.5 font-medium">
            {formatRange(text, before)}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ name, now, then }) => (
          <tr key={name} className="border-b border-border align-top">
            <th scope="row" className="py-1.5 pr-3 text-left font-normal">
              {name}
            </th>
            <td className="py-1.5 pr-3 tabular-nums">{now}</td>
            <td className="py-1.5 tabular-nums">{then}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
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
