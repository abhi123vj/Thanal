import { formatShortMonth } from "@/lib/dates";
import { HEADACHE_DAYS } from "../domain/facts";
import type { MonthStats } from "../domain/stats";

export const COVERAGE_TEXT = {
  full: null,
  soFar: "so far",
  partial: "part of the month",
  none: "no data",
} as const;

/** Days with a headache but no migraine, so the two parts add up. */
export const otherDays = (month: MonthStats) =>
  month.coverage === "none" ? null : month.headacheDays - month.migraineDays;

/** The figures behind the chart. Also used in the report. */
export function MonthTable({ months }: { months: readonly MonthStats[] }) {
  const cell = "px-1 py-2 text-right align-top font-normal";
  return (
    <table className="w-full text-sm tabular-nums">
      <caption className="sr-only">Episodes and headache days by month</caption>
      <thead className="border-b border-control">
        <tr>
          <th scope="col" rowSpan={2} className="py-2 pr-1 text-left align-bottom">
            Month
          </th>
          <th scope="col" rowSpan={2} className={`${cell} align-bottom`}>
            Episodes
          </th>
          <th scope="colgroup" colSpan={3} className={`${cell} pb-0`}>
            {HEADACHE_DAYS}
          </th>
        </tr>
        <tr>
          <th scope="col" className={cell}>
            Migraine
          </th>
          <th scope="col" className={cell}>
            Other
          </th>
          <th scope="col" className={cell}>
            All
          </th>
        </tr>
      </thead>
      <tbody>
        {months.map((m) => (
          <tr key={m.month} className="border-b border-control/40">
            <th scope="row" className="py-2 pr-1 text-left align-top font-normal">
              {formatShortMonth(m.month)} {m.month.slice(0, 4)}
              {m.coverage !== "full" && m.coverage !== "none" && (
                <span className="block text-text-muted">{COVERAGE_TEXT[m.coverage]}</span>
              )}
            </th>
            {m.coverage === "none" ? (
              <td colSpan={4} className={`${cell} text-text-muted`}>
                No data
              </td>
            ) : (
              <>
                <td className={cell}>{m.episodes}</td>
                <td className={cell}>{m.migraineDays}</td>
                <td className={cell}>{otherDays(m)}</td>
                <td className={cell}>{m.headacheDays}</td>
              </>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
