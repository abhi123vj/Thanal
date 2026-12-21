"use client";

import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useRecords } from "@/features/records/components/records-provider";
import { useSavedText } from "@/features/records/components/sync-status";
import type { LocalDate } from "@/lib/dates";
import { checkInOn } from "../domain/check-in";
import { CheckInForm } from "./check-in-form";

/** A sheet, not a page, so it opens without a connection (D-14). */
export function CheckInSheet({
  date,
  today,
  open,
  onOpenChange,
}: {
  date: LocalDate;
  today: LocalDate;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const text = useText();
  const { t } = text;
  const { checkIns } = useRecords();
  // Nothing to report until something is answered.
  const savedText = useSavedText(checkInOn(checkIns, date) ? date : null);
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={
        date === today
          ? t("checkIn.todayTitle")
          : t("checkIn.dateTitle", { date: text.date(date) })
      }
      description={t("checkIn.optional")}
      footer={
        <div className="flex items-center justify-between gap-3">
          <p role="status" className="text-sm text-text-muted">
            {savedText}
          </p>
          <Button size="lg" onClick={() => onOpenChange(false)}>
            {t("common.done")}
          </Button>
        </div>
      }
    >
      {open && <CheckInForm date={date} />}
    </Sheet>
  );
}
