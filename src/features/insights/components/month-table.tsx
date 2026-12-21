"use client";

import { useText } from "@/components/text-provider";
import type { Text } from "@/lib/i18n";
import type { MonthStats } from "../domain/stats";

/** A note on a month that is not all there, or null. */
export const coverageText = ({ t }: Text, coverage: MonthStats["coverage"]) =>
  coverage === "full" ? null : t(`insights.coverage.${coverage}`);

/** Days with a headache but no migraine, so the two parts add up. */
export const otherDays = (month: MonthStats) =>
  month.coverage === "none" ? null : month.headacheDays - month.migraineDays;

/** The figures behind the chart. Also used in the report. */
export function MonthTable({ months }: { months: readonly MonthStats[] }) {
  const text = useText();
  const { t } = text;
  const cell = "px-1 py-2 text-right align-top font-normal";
  return (
    <table className="w-full text-sm tabular-nums">
      <caption className="sr-only">{t("insights.monthTable")}</caption>
      <thead className="border-b border-control">
        <tr>
          <th scope="col" rowSpan={2} className="py-2 pr-1 text-left align-bottom">
            {t("insights.month")}
          </th>
          <th scope="col" rowSpan={2} className={`${cell} align-bottom`}>
            {t("insights.episodes")}
          </th>
          <th scope="colgroup" colSpan={3} className={`${cell} pb-0`}>
            {t("insights.headacheDays")}
          </th>
        </tr>
        <tr>
          <th scope="col" className={cell}>
            {t("labels.type.migraine")}
          </th>
          <th scope="col" className={cell}>
            {t("common.other")}
          </th>
          <th scope="col" className={cell}>
            {t("common.all")}
          </th>
        </tr>
      </thead>
      <tbody>
        {months.map((m) => (
          <tr key={m.month} className="border-b border-border">
            <th scope="row" className="py-2 pr-1 text-left align-top font-normal">
              {text.shortMonth(m.month)} {m.month.slice(0, 4)}
              {m.coverage !== "full" && m.coverage !== "none" && (
                <span className="block text-text-muted">{coverageText(text, m.coverage)}</span>
              )}
            </th>
            {m.coverage === "none" ? (
              <td colSpan={4} className={`${cell} text-text-muted`}>
                {t("insights.noData")}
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
