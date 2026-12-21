"use client";

import { Download, Printer } from "lucide-react";
import { useState } from "react";
import { Page } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { RangePicker, useRange } from "@/features/insights/components/range-picker";
import { useToday } from "@/features/insights/components/use-today";
import { count } from "@/features/insights/domain/facts";
import { formatRange } from "@/features/insights/domain/ranges";
import { episodeStats, medicationStats } from "@/features/insights/domain/stats";
import { useRecords } from "@/features/records/components/records-provider";
import { useOnline } from "@/features/records/components/sync-status";
import {
  checkInsIn, checkInTable, dosesIn, doseTable, episodesIn, episodeTable,
} from "../domain/tables";
import { downloadCsv, fileName, printReport } from "./download";
import { ReportDocument } from "./report-document";
import "./report.css";

export function ReportsView() {
  const records = useRecords();
  const { episodes, doses, customOptions, checkIns, isComplete, hasUnsynced, unreadableCount } =
    records;
  const online = useOnline();
  const today = useToday();
  const state = useRange(today);
  const { range, error } = state;
  const [includeNotes, setIncludeNotes] = useState(true);

  const rangeCheckIns = error ? [] : checkInsIn(checkIns, range);
  const empty =
    !error &&
    episodeStats(episodes, range, checkIns).headacheDays === 0 &&
    medicationStats(doses, range).doses === 0 &&
    rangeCheckIns.length === 0;
  const blocked = Boolean(error) || empty;

  const warnings = [
    (!isComplete || !online) &&
      "This device could not check for newer records, so this may be incomplete.",
    hasUnsynced && "Some changes made on this device have not synced yet. They are included here.",
    unreadableCount > 0 &&
      `${count(unreadableCount, "record")} could not be read by this version of Thanal and ${
        unreadableCount === 1 ? "is" : "are"
      } left out.`,
  ].filter((w) => w !== false);

  return (
    <Page title="Report" back={{ href: "/insights", label: "Insights" }}>
      <div className="mb-4 grid gap-4 print:hidden">
        <div>
          <RangePicker state={state} today={today} />
          {!error && (
            <p className="mt-3" aria-live="polite">
              {formatRange(range)}
            </p>
          )}
        </div>
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            className="size-6 shrink-0 accent-primary-strong"
            checked={includeNotes}
            onChange={(e) => setIncludeNotes(e.target.checked)}
          />
          Include notes
        </label>
        {empty && (
          <p role="status">
            Nothing recorded in this range, so there is nothing to export. Choose other dates.
          </p>
        )}
        <div>
          <Button
            size="lg"
            className="w-full"
            disabled={blocked}
            onClick={() => printReport(fileName("report", range))}
          >
            <Printer aria-hidden />
            Save as PDF
          </Button>
          <p className="mt-1 text-sm text-text-muted">
            Opens your device&rsquo;s print dialog, where you can save a PDF or print.
          </p>
        </div>
        <Card>
          <h2 className="font-semibold">Export CSV</h2>
          <p className="text-sm text-text-muted">Files for a spreadsheet, for the same dates.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={blocked}
              onClick={() =>
                downloadCsv(
                  fileName("episodes", range),
                  episodeTable(episodesIn(episodes, range), customOptions, includeNotes),
                )
              }
            >
              <Download aria-hidden />
              Episodes
            </Button>
            <Button
              variant="outline"
              disabled={blocked}
              onClick={() =>
                downloadCsv(
                  fileName("doses", range),
                  doseTable(dosesIn(doses, range), episodes, includeNotes),
                )
              }
            >
              <Download aria-hidden />
              Doses
            </Button>
            {rangeCheckIns.length > 0 && (
              <Button
                variant="outline"
                disabled={blocked}
                onClick={() =>
                  downloadCsv(
                    fileName("check-ins", range),
                    checkInTable(rangeCheckIns, customOptions),
                  )
                }
              >
                <Download aria-hidden />
                Check-ins
              </Button>
            )}
          </div>
        </Card>
        <p className="text-sm text-text-muted">
          Saved files are not protected. Anyone who can open them can read your records.
        </p>
      </div>
      {!blocked && (
        <ReportDocument
          records={records}
          range={range}
          today={today}
          includeNotes={includeNotes}
          warnings={warnings}
        />
      )}
    </Page>
  );
}
