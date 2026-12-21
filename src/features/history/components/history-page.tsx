"use client";

import Link from "next/link";
import { Page } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRecords } from "@/features/records/components/records-provider";
import { useOnline } from "@/features/records/components/sync-status";
import { CalendarView } from "./calendar-view";
import { type HistoryState, useHistoryState } from "./history-state";
import { ListView } from "./list-view";
import { MedicationView } from "./medication-view";

const VIEWS = [
  { value: "calendar", label: "Calendar", View: CalendarView },
  { value: "list", label: "List", View: ListView },
  { value: "medication", label: "Medication", View: MedicationView },
] as const;

export function HistoryPage() {
  const { userId, isComplete } = useRecords();
  const online = useOnline();
  const { state, update, keep } = useHistoryState(userId);
  return (
    <Page
      title="History"
      actions={
        <Button asChild variant="outline">
          <Link href="/episodes/new" onNavigate={keep}>
            Add past episode
          </Link>
        </Button>
      }
    >
      <Tabs
        value={state.view}
        onValueChange={(view) => update({ view: view as HistoryState["view"] })}
        onClickCapture={(event) => {
          if ((event.target as Element).closest('a[href^="/episodes/"]')) keep();
        }}
      >
        <TabsList aria-label="View" className="mb-4">
          {VIEWS.map(({ value, label }) => (
            <TabsTrigger key={value} value={value}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        {!isComplete && (
          <p className="mb-4 text-sm text-text-muted">
            {online
              ? "Older records may still be loading."
              : "Older records may be missing until you are online."}
          </p>
        )}
        {VIEWS.map(({ value, View }) => (
          <TabsContent key={value} value={value}>
            <View state={state} update={update} />
          </TabsContent>
        ))}
      </Tabs>
    </Page>
  );
}
