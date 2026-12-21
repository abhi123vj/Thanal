"use client";

import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useRecords } from "@/features/records/components/records-provider";
import { useSavedText } from "@/features/records/components/sync-status";
import { formatDate, type LocalDate } from "@/lib/dates";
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
  const { checkIns } = useRecords();
  // Nothing to report until something is answered.
  const savedText = useSavedText(checkInOn(checkIns, date) ? date : null);
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={date === today ? "Today's check-in" : `Check-in for ${formatDate(date)}`}
      description="Every question is optional. Each answer is saved as you tap it."
      footer={
        <div className="flex items-center justify-between gap-3">
          <p role="status" className="text-sm text-text-muted">
            {savedText}
          </p>
          <Button size="lg" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </div>
      }
    >
      {open && <CheckInForm date={date} />}
    </Sheet>
  );
}
