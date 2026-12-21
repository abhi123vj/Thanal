import {
  describeDuration, describeEnd, describeStart,
} from "@/features/episodes/domain/describe";
import {
  type Episode, IMPACT_LABELS, IMPACTS, severityWord, TYPE_LABELS,
} from "@/features/episodes/domain/episode";
import { PainMap } from "@/features/insights/components/pain-map";
import { ReliefList } from "@/features/insights/components/relief-list";
import { MonthTable } from "@/features/insights/components/month-table";
import {
  checkInFacts, count, episodeFacts, type Fact, HEADACHE_DAYS, medicationFacts, scaleFact,
  startDayNote,
} from "@/features/insights/domain/facts";
import { type DateRange, formatRange, previousRange } from "@/features/insights/domain/ranges";
import {
  checkInStats, type EpisodeStats, episodeStats, firstRecordDate, medicationStats, monthlyStats,
} from "@/features/insights/domain/stats";
import {
  AURA_ANSWER_LABELS, auraTypeLabel, locationLabel, qualityLabel,
} from "@/features/episodes/domain/details";
import {
  CATEGORY_LABELS, describePeriod, type Dose, EFFECT_LABELS, type Effect,
} from "@/features/medications/domain/medication";
import { optionLabel, symptomLabel } from "@/features/options/domain/options";
import type { Records } from "@/features/records/data/records";
import { formatDate, type LocalDate, localTimeOf, monthOf, startOfMonth } from "@/lib/dates";
import { dosesIn, episodesIn, reliefText } from "../domain/tables";

const NOT_RECORDED = "Not recorded";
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
    e.symptomIds.map((id) => symptomLabel(id, customOptions)).join(", ") || NOT_RECORDED;
  /** v1.1 details, only when recorded, so older episodes read as before. */
  const details = (e: Episode) =>
    [
      e.painLocationIds.length > 0 && `Location: ${e.painLocationIds.map(locationLabel).join(", ")}`,
      e.painQualityIds.length > 0 &&
        `Pain was: ${e.painQualityIds.map(qualityLabel).join(", ")}`,
      e.aura &&
        `Aura: ${AURA_ANSWER_LABELS[e.aura.present]}${
          e.aura.typeIds.length ? ` (${e.aura.typeIds.map(auraTypeLabel).join(", ")})` : ""
        }`,
      e.triggerIds.length > 0 &&
        `Possible triggers: ${e.triggerIds
          .map((id) => optionLabel("trigger", id, customOptions))
          .join(", ")}`,
      e.reliefMethods.length > 0 && `Other relief: ${reliefText(e, customOptions)}`,
    ].filter((line): line is string => Boolean(line));
  const periodOf = (ids: readonly string[]) => {
    const found = ids.length === 1 && medications.find((m) => m.id === ids[0]);
    return found ? describePeriod(found) : null;
  };

  return (
    <article aria-label="Report preview" className="report grid gap-6 rounded-card border border-border bg-surface p-4 print:border-0 sm:p-6 [&_h2]:text-lg [&_h2]:font-semibold">
      <header>
        <h2>Headache and migraine record</h2>
        <p className="font-medium">{formatRange(range)}</p>
        <p className="text-sm text-text-muted">Created with Thanal on {formatDate(today)}</p>
        <p className="mt-2">
          Everything here was recorded by the person themselves. &ldquo;{NOT_RECORDED}&rdquo; and
          blanks mean no answer was given, not that the answer was no. Days without an entry are
          days with nothing recorded.
        </p>
        <p className="mt-2 font-medium">Discuss this with your doctor.</p>
        {warnings.map((warning) => (
          <p key={warning} className="mt-2 border-l-2 border-control pl-3">
            {warning}
          </p>
        ))}
      </header>

      <section>
        <h2>Summary</h2>
        <FactTable facts={[...episodeFacts(stats), ...medicationFacts(medication)]} />
        <p className="mt-2 text-sm text-text-muted">{startDayNote(stats.startDayOnly)}</p>
      </section>

      <section className="keep-together">
        <h2>Compared with the period before</h2>
        {comparable ? (
          <ComparisonTable current={stats} previous={previous} before={before} range={range} />
        ) : (
          <p>
            There are no records from before {formatDate(range.from)}, so there is nothing to
            compare with.
          </p>
        )}
      </section>

      <section>
        <h2>By month</h2>
        <MonthTable months={months} />
        {firstRecord && startOfMonth(monthOf(firstRecord)) > range.from && (
          <p className="mt-2 text-sm text-text-muted">
            The first record is from {formatDate(firstRecord)}. There is no data for earlier
            months.
          </p>
        )}
      </section>

      <section className="keep-together">
        <h2>Symptoms</h2>
        {stats.symptoms.answered === 0 ? (
          <p>{NOT_RECORDED}</p>
        ) : (
          <>
            <p className="text-sm text-text-muted">
              From the {count(stats.symptoms.answered, "episode")} with symptoms recorded, out of{" "}
              {stats.episodes}
            </p>
            <Tally
              items={stats.symptoms.items.map(({ id, count: uses }) => ({
                name: symptomLabel(id, customOptions),
                value: `${uses} of ${stats.symptoms.answered}`,
              }))}
            />
          </>
        )}
      </section>

      {stats.locations.answered > 0 && (
        <section className="keep-together">
          <h2>Pain location</h2>
          <p className="text-sm text-text-muted">
            From the {count(stats.locations.answered, "episode")} with a location recorded, out of{" "}
            {stats.episodes}. Darker areas were recorded more often.
          </p>
          <PainMap tally={stats.locations} />
          <Tally
            items={stats.locations.items.map(({ id, count: uses }) => ({
              name: locationLabel(id),
              value: `${uses} of ${stats.locations.answered}`,
            }))}
          />
        </section>
      )}

      {stats.triggers.answered > 0 && (
        <section className="keep-together">
          <h2>Possible triggers</h2>
          <p className="text-sm text-text-muted">
            Recorded alongside {count(stats.triggers.answered, "episode")}, out of{" "}
            {stats.episodes}. What the person noticed beforehand, not a cause.
          </p>
          <Tally
            items={stats.triggers.items.map(({ id, count: uses }) => ({
              name: optionLabel("trigger", id, customOptions),
              value: `${uses} of ${stats.triggers.answered}`,
            }))}
          />
        </section>
      )}

      <section className="keep-together">
        <h2>Daily activity</h2>
        <Tally
          items={[
            ...IMPACTS.map((impact) => ({
              name: IMPACT_LABELS[impact],
              value: count(stats.impact[impact], "episode"),
            })),
            { name: NOT_RECORDED, value: count(stats.impact.notRecorded, "episode") },
          ]}
        />
      </section>

      <section>
        <h2>Medication</h2>
        {medication.doses === 0 ? (
          <p>Nothing recorded in this range.</p>
        ) : (
          <>
            <p className="text-sm text-text-muted">
              With the answers given to &ldquo;Did it help?&rdquo;, counted by dose
            </p>
            <ul className="mt-1 grid gap-2">
              {medication.medications.map((m) => (
                <li key={m.name}>
                  <span className="block break-words">
                    <span className="font-medium">{m.name}</span> ({CATEGORY_LABELS[m.category]}):{" "}
                    {count(m.doses, "dose")} on {count(m.days, "day")}
                    {periodOf(m.medicationIds) && `. ${periodOf(m.medicationIds)}`}
                  </span>
                  <span className="block">
                    {EFFECT_ORDER.map((e) => `${EFFECT_LABELS[e]} ${m.effects[e]}`).join(", ")},{" "}
                    not recorded {m.effects.notRecorded}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {stats.relief.answered > 0 && (
        <section className="keep-together">
          <h2>Other relief</h2>
          <p className="text-sm text-text-muted">
            From the {count(stats.relief.answered, "episode")} with any recorded, out of{" "}
            {stats.episodes}
          </p>
          <ReliefList relief={stats.relief} customOptions={customOptions} />
        </section>
      )}

      {checkIn.days > 0 && (
        <section className="keep-together">
          <h2>Daily check-ins</h2>
          <FactTable
            facts={[
              ...checkInFacts(checkIn),
              ...checkIn.custom.map(({ id, summary }) =>
                scaleFact(optionLabel("check_in_factor", id, customOptions), summary),
              ),
            ]}
          />
          <p className="mt-2 text-sm text-text-muted">
            Scores are from 1, low, to 5, high. Days without a check-in were not asked about.
          </p>
        </section>
      )}

      <section>
        <h2>Episodes</h2>
        {listed.length === 0 && <p>No episode started in this range.</p>}
        <ol>
          {listed.map((e) => {
            const taken = doses.filter((d) => d.episodeId === e.id).toReversed();
            return (
              <li key={e.id} className="border-t border-border py-2">
                <h3 className="font-medium">
                  {describeStart(e)}: {TYPE_LABELS[e.type]}
                </h3>
                <p>
                  Severity: {severityText(e.painPeak)}. Ended: {endText(e)}. Daily activity:{" "}
                  {e.impact ? IMPACT_LABELS[e.impact] : NOT_RECORDED}.
                </p>
                <p className="break-words">Symptoms: {symptomNames(e)}</p>
                {details(e).map((line) => (
                  <p key={line} className="break-words">
                    {line}
                  </p>
                ))}
                {taken.length > 0 && (
                  <p className="break-words">Medication: {taken.map(doseText).join("; ")}</p>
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
          <h2>Other doses</h2>
          <p className="text-sm text-text-muted">Not linked to an episode listed above</p>
          <ol>
            {takenDoses
              .filter((d) => !d.episodeId || !listedIds.has(d.episodeId))
              .map((d) => (
                <li key={d.id} className="border-t border-border py-1 break-words">
                  {formatDate(d.takenDate)}
                  {timeText(d)}: {doseText(d)}
                  {includeNotes && d.notes && <Notes text={d.notes} />}
                </li>
              ))}
          </ol>
        </section>
      )}
      {!includeNotes && <p className="text-sm text-text-muted">Notes are left out of this report.</p>}
    </article>
  );
}

function severityText(value: number | null) {
  if (value === null) return NOT_RECORDED;
  return value === 0 ? "0 of 10 (no pain)" : `${value} of 10 (${severityWord(value)})`;
}

function endText(e: Episode) {
  if (e.status === "ongoing") return "Ongoing";
  if (!e.endDate) return NOT_RECORDED;
  const duration = describeDuration(e);
  return duration ? `${describeEnd(e)}, after ${duration}` : describeEnd(e);
}

const timeText = (d: Dose) =>
  d.takenPrecision === "dateOnly"
    ? ""
    : `, ${d.takenPrecision === "approximate" ? "about " : ""}${localTimeOf(d.takenAt, d.timeZone)}`;

const doseText = (d: Dose) =>
  `${d.medicationName}${d.dose ? ` ${d.dose}` : ""}, helped: ${
    d.effect ? EFFECT_LABELS[d.effect] : "not recorded"
  }${d.sideEffects ? `, side effects: ${d.sideEffects}` : ""}`;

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
  const severity = (s: EpisodeStats) =>
    s.severity.average === null ? NOT_RECORDED : `${s.severity.average.toFixed(1)} of 10`;
  const rows = [
    { name: "Episodes", now: String(current.episodes), then: String(previous.episodes) },
    { name: "Migraine days", now: String(current.migraineDays), then: String(previous.migraineDays) },
    { name: HEADACHE_DAYS, now: String(current.headacheDays), then: String(previous.headacheDays) },
    { name: "Average severity", now: severity(current), then: severity(previous) },
  ];
  return (
    <table className="w-full">
      <caption className="sr-only">This period and the one before it</caption>
      <thead>
        <tr className="border-b border-border text-left align-bottom">
          <th scope="col" className="py-1.5 pr-3 font-normal">
            <span className="sr-only">Figure</span>
          </th>
          <th scope="col" className="py-1.5 pr-3 font-medium">
            {formatRange(range)}
          </th>
          <th scope="col" className="py-1.5 font-medium">
            {formatRange(before)}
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
  return (
    <p className="break-words whitespace-pre-wrap">
      Notes{about && ` on ${about}`}: {text}
    </p>
  );
}

function FactTable({ facts }: { facts: readonly Fact[] }) {
  return (
    <table className="w-full">
      <caption className="sr-only">Summary figures</caption>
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
