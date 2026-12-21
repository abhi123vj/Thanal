"use client";

import Link from "next/link";
import { Page } from "@/components/page";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRecords } from "@/features/records/components/records-provider";
import { setBackToHistory } from "@/features/episodes/components/back-link";
import { useOnline } from "@/features/records/components/use-sync";
import { CalendarView } from "./calendar-view";
import { type HistoryState, useHistoryState } from "./history-state";
import { HistorySummary } from "./history-summary";
import { ListView } from "./list-view";
import { MedicationView } from "./medication-view";

const VIEWS = [
  { value: "calendar", View: CalendarView },
  { value: "list", View: ListView },
  { value: "medication", View: MedicationView },
] as const;

export function HistoryPage() {
  const { t } = useText();
  const { userId, isComplete } = useRecords();
  const online = useOnline();
  const { state, update, keep } = useHistoryState(userId);
  return (
    <Page
      title={t("nav.history")}
      wide
      actions={
        <Button asChild variant="outline">
          <Link href="/episodes/new" onNavigate={keep}>
            {t("episode.addPast")}
          </Link>
        </Button>
      }
    >
      <HistorySummary state={state} update={update} onLeave={keep} />
      <Tabs
        value={state.view}
        onValueChange={(view) => update({ view: view as HistoryState["view"] })}
        onClickCapture={(event) => {
          if (!(event.target as Element).closest('a[href^="/episodes/"]')) return;
          keep();
          setBackToHistory();
        }}
      >
        <TabsList aria-label={t("history.view")} className="mb-4 lg:max-w-md">
          {VIEWS.map(({ value }) => (
            <TabsTrigger key={value} value={value}>
              {t(`history.${value}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        {!isComplete && (
          <p className="mb-4 text-sm text-text-muted">
            {online
              ? t("history.stillLoading")
              : t("history.missingOffline")}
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
