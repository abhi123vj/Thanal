"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useRecords } from "@/features/records/components/records-provider";
import type { LocalDate } from "@/lib/dates";
import { checkInOn, isAnswered } from "../domain/check-in";
import { describeCheckIn } from "../domain/describe";
import { CheckInSheet } from "./check-in-sheet";

/**
 * Home's check-in, once the user has turned it on (CHK-1). It never mentions
 * a missed day (CHK-4), and Home leaves it out during an attack.
 */
export function CheckInCard({ today }: { today: LocalDate }) {
  const { checkIns, customOptions, profile } = useRecords();
  const [open, setOpen] = useState(false);
  if (!profile?.checkInEnabled) return null;
  const done = checkInOn(checkIns, today);
  const answered = done && isAnswered(done);
  return (
    <Card aria-labelledby="check-in">
      <h2 id="check-in" className="font-semibold">
        Daily check-in
      </h2>
      {answered ? (
        <p className="mt-1 break-words text-text-muted">
          {describeCheckIn(done, customOptions).join(" · ")}
        </p>
      ) : (
        <p className="mt-1 text-text-muted">A few taps about today, if you like.</p>
      )}
      <Button variant="outline" className="mt-3" onClick={() => setOpen(true)}>
        {answered ? "Change today's check-in" : "Check in for today"}
      </Button>
      <CheckInSheet date={today} today={today} open={open} onOpenChange={setOpen} />
    </Card>
  );
}
