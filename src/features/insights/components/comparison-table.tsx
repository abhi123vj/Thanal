"use client";

import { useText } from "@/components/text-provider";
import type { LocalDate } from "@/lib/dates";
import type { Comparison } from "../domain/comparison";
import { formatRange, lengthOf } from "../domain/ranges";
import { measureLabel, measureText } from "../domain/words";
import { FiguresTable } from "./figures-table";
import { ChangeMark } from "./overview";

/** Two periods side by side. Also used in the report. */
export function ComparisonTable({
  comparison: { current, previous, status, changes },
  months,
  firstRecord,
}: {
  comparison: Comparison;
  /** null for own dates. */
  months: number | null;
  firstRecord: LocalDate | null;
}) {
  const text = useText();
  const { t } = text;
  if (status === "none") {
    return <p>{t("insights.comparison.none", { range: formatRange(text, previous) })}</p>;
  }
  const [now, then] = [lengthOf(current), lengthOf(previous)];
  const missing = <span className="text-text-muted">{t("insights.comparison.tooFew")}</span>;
  const rows = changes
    // A figure that neither period has says nothing.
    .filter((c) => c.now !== null || c.then !== null)
    .map((change) => ({
      key: change.measure,
      cells: [
        measureLabel(text, change.measure),
        measureText(text, change.measure, change.now) ?? missing,
        measureText(text, change.measure, change.then) ?? missing,
        ...(status === "ready" ? [<ChangeMark key="change" change={change} />] : []),
      ],
    }));
  const period = (name: string, range: typeof current) => (
    <div className="flex flex-wrap gap-x-2">
      <dt className="font-medium">{name}</dt>
      <dd>{formatRange(text, range)}</dd>
    </div>
  );
  return (
    <>
      <dl className="mb-2 text-sm">
        {period(t("insights.comparison.now"), current)}
        {period(t("insights.comparison.before"), previous)}
      </dl>
      <p className="mb-2 text-sm text-text-muted">
        {months === null ? t("insights.comparison.own") : t("insights.comparison.months")}
        {now !== then && ` ${t("insights.comparison.lengths", { now, then })}`}
        {status === "partial" &&
          firstRecord &&
          ` ${t("insights.comparison.partial", { date: text.date(firstRecord) })}`}
      </p>
      <FiguresTable
        caption={t("insights.comparison.title")}
        head={[
          t("insights.comparison.figure"),
          t("insights.comparison.now"),
          t("insights.comparison.before"),
          ...(status === "ready" ? [t("insights.comparison.change")] : []),
        ]}
        rows={rows}
      />
      {status === "ready" && (
        <p className="mt-2 text-sm text-text-muted">{t("insights.comparison.meaning")}</p>
      )}
    </>
  );
}
