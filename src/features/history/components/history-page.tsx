"use client";

import Link from "next/link";
import { Tabs } from "radix-ui";
import { Page } from "@/components/page";
import { Button } from "@/components/ui/button";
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
      <Tabs.Root
        value={state.view}
        onValueChange={(view) => update({ view: view as HistoryState["view"] })}
        onClickCapture={(event) => {
          if ((event.target as Element).closest('a[href^="/episodes/"]')) keep();
        }}
      >
        <Tabs.List
          aria-label="View"
          className="mb-4 flex rounded-lg border border-control bg-surface p-0.5"
        >
          {VIEWS.map(({ value, label }) => (
            <Tabs.Trigger
              key={value}
              value={value}
              className="min-h-11 flex-auto rounded-md px-1 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[state=active]:bg-primary data-[state=active]:font-semibold data-[state=active]:text-on-primary"
            >
              {label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {!isComplete && (
          <p className="mb-4 text-sm text-text-muted">
            {online
              ? "Older records may still be loading."
              : "Older records may be missing until you are online."}
          </p>
        )}
        {VIEWS.map(({ value, View }) => (
          <Tabs.Content
            key={value}
            value={value}
            className="outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <View state={state} update={update} />
          </Tabs.Content>
        ))}
      </Tabs.Root>
    </Page>
  );
}
