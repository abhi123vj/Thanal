"use client";

import { CalendarDays } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId } from "react";
import { useText } from "@/components/text-provider";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { useRecords } from "@/features/records/components/records-provider";
import { monthOf } from "@/lib/dates";
import { openHistoryOn } from "./history-state";
import { CalendarKey, MonthGrid } from "./month-grid";
import { useToday } from "./use-today";

/** Home's calendar of the current month. A day opens in History. */
export function MonthPreview() {
  const text = useText();
  const { userId } = useRecords();
  const router = useRouter();
  const today = useToday();
  const month = monthOf(today);
  const id = useId();
  return (
    // Less padding at 320 px, so that each day stays close to 44 px wide.
    <Card aria-labelledby={id} className="px-1.5 sm:px-5">
      <div className="px-2.5 sm:px-0">
        <SectionHeading id={id} title={text.month(month)} icon={CalendarDays} />
      </div>
      <MonthGrid
        month={month}
        today={today}
        labelledBy={id}
        onSelect={(day) => {
          openHistoryOn(userId, day);
          router.push("/history");
        }}
      />
      <CalendarKey />
    </Card>
  );
}
