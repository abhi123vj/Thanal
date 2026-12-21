import {
  describeDuration, describeEnd, describeStart,
} from "@/features/episodes/domain/describe";
import {
  type Episode, IMPACT_LABELS, IMPACTS, severityWord, TYPE_LABELS,
} from "@/features/episodes/domain/episode";
import { MonthTable } from "@/features/insights/components/month-table";
import {
  count, episodeFacts, type Fact, medicationFacts, startDayNote,
} from "@/features/insights/domain/facts";
import { type DateRange, formatRange } from "@/features/insights/domain/ranges";
import {
  episodeStats, firstRecordDate, medicationStats, monthlyStats,
} from "@/features/insights/domain/stats";
import {
  CATEGORY_LABELS, type Dose, EFFECT_LABELS, type Effect,
} from "@/features/medications/domain/medication";
import { symptomLabel } from "@/features/options/domain/symptoms";
import type { Records } from "@/features/records/data/records";
import { formatDate, type LocalDate, localTimeOf, monthOf, startOfMonth } from "@/lib/dates";
import { dosesIn, episodesIn } from "../domain/tables";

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
  const { episodes, doses, customOptions } = records;
  const stats = episodeStats(episodes, range);
  const medication = medicationStats(doses, range);
  const firstRecord = firstRecordDate(episodes, doses);
  const months = monthlyStats(episodes, range, today, firstRecord).filter(
    (m) => m.coverage !== "none",
  );
  const listed = episodesIn(episodes, range);
  const listedIds = new Set(listed.map((e) => e.id));
  const takenDoses = dosesIn(doses, range);
  const symptomNames = (e: Episode) =>
    e.symptomIds.map((id) => symptomLabel(id, customOptions)).join(", ") || NOT_RECORDED;

  return (
    <article aria-label="Report preview" className="report grid gap-6 rounded-xl bg-surface p-4 [&_h2]:text-lg [&_h2]:font-semibold">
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

      <section>
        <h2>Episodes</h2>
        {listed.length === 0 && <p>No episode started in this range.</p>}
        <ol>
          {listed.map((e) => {
            const taken = doses.filter((d) => d.episodeId === e.id).toReversed();
            return (
              <li key={e.id} className="border-t border-control/40 py-2">
                <h3 className="font-medium">
                  {describeStart(e)}: {TYPE_LABELS[e.type]}
                </h3>
                <p>
                  Severity: {severityText(e.painPeak)}. Ended: {endText(e)}. Daily activity:{" "}
                  {e.impact ? IMPACT_LABELS[e.impact] : NOT_RECORDED}.
                </p>
                <p className="break-words">Symptoms: {symptomNames(e)}</p>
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
                <li key={d.id} className="border-t border-control/40 py-1 break-words">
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
  }`;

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
          <tr key={name} className="border-b border-control/40 align-top">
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
