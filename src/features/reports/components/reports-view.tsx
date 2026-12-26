"use client";

import { Download, Printer } from "lucide-react";
import { useState } from "react";
import { Page } from "@/components/page";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { RangePicker, useRange } from "@/features/insights/components/range-picker";
import { useToday } from "@/features/insights/components/use-today";
import { describeRange, rangeWithDays } from "@/features/insights/domain/words";
import { episodeStats, medicationStats } from "@/features/insights/domain/stats";
import { useRecords } from "@/features/records/components/records-provider";
import { useOnline } from "@/features/records/components/use-sync";
import {
  checkInsIn, checkInTable, dosesIn, doseTable, episodesFromBefore, episodesIn, episodeTable,
} from "../domain/tables";
import { reportChecks } from "../domain/checks";
import { CheckBeforeSharing } from "./check-before-sharing";
import { downloadCsv, fileName, printReport } from "./download";
import { ReportDocument } from "./report-document";
import "./report.css";

export function ReportsView() {
  const text = useText();
  const { t } = text;
  const records = useRecords();
  const { episodes, doses, customOptions, checkIns, isComplete, hasUnsynced, unreadableCount } =
    records;
  const online = useOnline();
  const today = useToday();
  const state = useRange(today);
  const { range, error, months } = state;
  const [includeNotes, setIncludeNotes] = useState(true);
  /** Kept nowhere: it is only for the page being printed (D-70). */
  const [name, setName] = useState("");
  const [includeEpisodes, setIncludeEpisodes] = useState(true);

  const rangeCheckIns = error ? [] : checkInsIn(checkIns, range);
  const empty =
    !error &&
    episodeStats(episodes, range, checkIns).headacheDays === 0 &&
    medicationStats(doses, range).doses === 0 &&
    rangeCheckIns.length === 0;
  const blocked = Boolean(error) || empty;

  const warnings = [
    (!isComplete || !online) && t("reports.warnings.notChecked"),
    hasUnsynced && t("reports.warnings.unsynced"),
    unreadableCount > 0 && t("reports.warnings.unreadable", { count: unreadableCount }),
  ].filter((w) => w !== false);

  return (
    <Page title={t("reports.title")} back={{ href: "/insights", label: t("nav.insights") }} wide>
      <div className="grid items-start gap-6 lg:grid-cols-[22rem_1fr]">
      <div className="grid gap-4 print:hidden lg:sticky lg:top-4">
        <div>
          <RangePicker state={state} today={today} />
          {!error && (
            <p className="mt-3" aria-live="polite">
              <span className="block font-medium">{describeRange(text, months)}</span>
              <span className="block text-text-muted">{rangeWithDays(text, range)}</span>
            </p>
          )}
        </div>
        <fieldset>
          <legend className="font-medium">{t("reports.include")}</legend>
          {[
            { label: t("reports.includeEpisodes"), checked: includeEpisodes, set: setIncludeEpisodes },
            { label: t("reports.includeNotes"), checked: includeNotes, set: setIncludeNotes },
          ].map(({ label, checked, set }) => (
            <label key={label} className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                className="size-6 shrink-0 accent-primary-strong"
                checked={checked}
                onChange={(e) => set(e.target.checked)}
              />
              {label}
            </label>
          ))}
          <p className="text-sm text-text-muted">{t("reports.includeNote")}</p>
        </fieldset>
        {empty && (
          <p role="status">
            {t("reports.empty")}
          </p>
        )}
        <Field label={t("reports.name")} hint={t("reports.nameNote")}>
          {(props) => (
            <input
              {...props}
              autoComplete="off"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        {!blocked && <CheckBeforeSharing checks={reportChecks(records, range)} />}
        <div>
          <Button
            size="lg"
            className="w-full"
            disabled={blocked}
            onClick={() => printReport(fileName("report", range))}
          >
            <Printer aria-hidden />
            {t("reports.savePdf")}
          </Button>
          <p className="mt-1 text-sm text-text-muted">
            {t("reports.savePdfNote")}
          </p>
        </div>
        <Card>
          <h2 className="font-semibold">{t("reports.csv")}</h2>
          <p className="text-sm text-text-muted">{t("reports.csvNote")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={blocked}
              onClick={() =>
                downloadCsv(
                  fileName("episodes", range),
                  episodeTable(
                    text,
                    [...episodesFromBefore(episodes, range), ...episodesIn(episodes, range)],
                    customOptions,
                    includeNotes,
                  ),
                )
              }
            >
              <Download aria-hidden />
              {t("reports.episodes")}
            </Button>
            <Button
              variant="outline"
              disabled={blocked}
              onClick={() =>
                downloadCsv(
                  fileName("doses", range),
                  doseTable(text, dosesIn(doses, range), episodes, includeNotes),
                )
              }
            >
              <Download aria-hidden />
              {t("reports.doses")}
            </Button>
            {rangeCheckIns.length > 0 && (
              <Button
                variant="outline"
                disabled={blocked}
                onClick={() =>
                  downloadCsv(
                    fileName("check-ins", range),
                    checkInTable(text, rangeCheckIns, customOptions),
                  )
                }
              >
                <Download aria-hidden />
                {t("reports.checkIns")}
              </Button>
            )}
          </div>
        </Card>
        <p className="text-sm text-text-muted">
          {t("reports.unprotected")}
        </p>
      </div>
      {!blocked && (
        <ReportDocument
          records={records}
          range={range}
          months={months}
          name={name.trim()}
          today={today}
          includeNotes={includeNotes}
          includeEpisodes={includeEpisodes}
          warnings={warnings}
        />
      )}
      </div>
    </Page>
  );
}
