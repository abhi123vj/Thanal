"use client";

import { cn } from "cn";
import { CloudAlert, CloudCheck, CloudOff, RefreshCw } from "lucide-react";
import { Popover } from "radix-ui";
import { useEffect, useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deviceTimeZone, localDateOf, localTimeOf } from "@/lib/dates";
import { discardFailures, isKeptOnDevice, retryFailures } from "../data/records";
import { announcement, type SyncState } from "../domain/sync";
import { useRecords } from "./records-provider";
import { type Sync, useSync } from "./use-sync";

const icons = {
  synced: CloudCheck,
  syncing: RefreshCw,
  waiting: CloudOff,
  failed: CloudAlert,
};

/**
 * One quiet place that says whether everything has reached the account (D-64):
 * above the page on a phone, at the foot of the navigation from 1024 px. It
 * stays in view while scrolling only when something needs attention.
 */
export function SyncStatus() {
  const sync = useSync();
  const { unreadableCount } = useRecords();
  const { t } = useText();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { state } = sync;
  const Icon = icons[state];
  const failed = state === "failed";
  return (
    <>
      <div
        className={cn(
          "pointer-events-none -mb-4 flex justify-end px-2 pt-1 print:hidden",
          "lg:fixed lg:bottom-5 lg:left-4.5 lg:z-40 lg:m-0 lg:w-54 lg:justify-start lg:p-0",
          failed && "sticky top-[env(safe-area-inset-top)] z-20 lg:top-auto",
        )}
      >
        <Popover.Root open={open} onOpenChange={setOpen}>
          <Popover.Trigger
            data-sync={state}
            className="group pointer-events-auto inline-flex min-h-11 max-w-full items-center rounded-full text-left text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            {/* The visible pill is smaller than the 44 px target around it. */}
            <span
              className={cn(
                "inline-flex min-h-8 min-w-0 items-center gap-1.5 rounded-full border px-2.5 transition-colors duration-150",
                failed
                  ? "border-danger/40 bg-surface font-medium text-danger shadow-soft"
                  : "border-transparent text-text-muted group-hover:bg-accent group-data-[state=open]:bg-accent",
              )}
            >
              <Icon
                key={state}
                aria-hidden
                className={cn(
                  "size-4 shrink-0",
                  state === "syncing" ? "animate-spin [animation-duration:1.8s]" : "animate-fade",
                  state === "synced" && "text-primary-strong",
                )}
              />
              {t(`sync.label.${state}`)}
            </span>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="end"
              sideOffset={4}
              collisionPadding={12}
              aria-label={t("sync.details")}
              className="z-50 w-[20rem] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-border bg-surface p-4 text-sm text-text shadow-soft outline-none data-[state=open]:animate-fade print:hidden"
            >
              <SyncDetails sync={sync} />
              {failed && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    onClick={() => {
                      retryFailures();
                      setOpen(false);
                    }}
                  >
                    {t("common.tryAgain")}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setOpen(false);
                      setConfirming(true);
                    }}
                  >
                    {t("common.discard")}
                  </Button>
                </div>
              )}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={t("sync.discardTitle")}
          confirmLabel={t("common.discard")}
          onConfirm={discardFailures}
        />
      </div>
      <Announcer state={state} />
      {unreadableCount > 0 && (
        <p className="mx-auto max-w-[40rem] px-4 pt-5 text-sm text-text-muted print:hidden">
          {t("sync.unreadable")}
        </p>
      )}
    </>
  );
}

function SyncDetails({ sync }: { sync: Sync }) {
  const text = useText();
  const { t } = text;
  const { state, hasChanges, online, lastSyncedAt } = sync;
  const kept = useKeptOnDevice();
  const body =
    state === "synced"
      ? t("sync.allSynced")
      : state === "syncing"
        ? t(hasChanges ? "sync.sending" : "sync.checking")
        : state === "failed"
          ? t("sync.refused", { count: sync.failedCount })
          : t(online ? "sync.unreachable" : "sync.offline");
  const more =
    state === "failed"
      ? t(sync.failuresKept ? "sync.refusedKept" : "sync.refusedNotKept")
      : state === "waiting"
        ? t(!kept ? "sync.notKept" : hasChanges ? "sync.kept" : "sync.nothingWaiting")
        : null;
  return (
    <div className="space-y-1.5">
      <p className="font-semibold">{body}</p>
      {more && <p>{more}</p>}
      {state === "failed" && <p>{t("sync.refusedAdvice")}</p>}
      {lastSyncedAt !== null && (
        <p className="text-text-muted">{t("sync.last", { when: describeWhen(text, lastSyncedAt) })}</p>
      )}
    </div>
  );
}

/** The time, with the date once it is no longer today. */
function describeWhen(text: ReturnType<typeof useText>, at: number): string {
  const zone = deviceTimeZone();
  const time = text.time(localTimeOf(new Date(at), zone));
  const date = localDateOf(new Date(at), zone);
  return date === localDateOf(new Date(), zone) ? time : `${text.dayMonth(date)}, ${time}`;
}

/** Never claims that changes are kept where the browser refused the storage. */
function useKeptOnDevice(): boolean {
  const [kept, setKept] = useState(true);
  useEffect(() => {
    let stopped = false;
    void isKeptOnDevice().then((answer) => !stopped && setKept(answer));
    return () => {
      stopped = true;
    };
  }, []);
  return kept;
}

/** Speaks up for trouble and its end. Ordinary syncing stays silent. */
function Announcer({ state }: { state: SyncState }) {
  const { t } = useText();
  const [said, setSaid] = useState<SyncState | null>(null);
  const next = announcement(said, state);
  if (next !== said) setSaid(next);
  return (
    <p role="status" className="sr-only print:hidden">
      {next === null ? "" : t(next === "synced" ? "sync.allSynced" : `sync.label.${next}`)}
    </p>
  );
}
