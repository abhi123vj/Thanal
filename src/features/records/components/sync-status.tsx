"use client";

import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { discardFailures, retryFailures } from "../data/records";
import { useRecords } from "./records-provider";

function watchOnline(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}
export const useOnline = () =>
  useSyncExternalStore(watchOnline, () => navigator.onLine, () => true);

/** "Saved." or "Saved on this device. Will sync." for one record. */
export function useSavedText(id: string | null): string {
  const { pendingIds, failedCount } = useRecords();
  if (!id) return "";
  if (!pendingIds.has(id)) return "Saved.";
  return failedCount > 0 ? "Not saved yet." : "Saved on this device. Will sync.";
}

/** App-wide: offline text, and changes the server refused. */
export function SyncStatus() {
  const online = useOnline();
  const { failedCount, unreadableCount } = useRecords();
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="mx-auto max-w-[40rem] px-4 print:hidden">
      <p role="status" className="mt-3 rounded-xl bg-info px-3 py-2 text-sm empty:hidden">
        {!online && "Offline. Entries are saved on this device."}
      </p>
      {unreadableCount > 0 && (
        <p className="pt-3 text-sm text-text-muted">
          Some records need a newer version of Thanal. Reload the page to see them.
        </p>
      )}
      {failedCount > 0 && (
        <div role="alert" className="mt-3 rounded-xl border border-danger p-4">
          <p>
            {failedCount === 1 ? "A change was" : `${failedCount} changes were`} not accepted by
            the server. It is still shown here, but will be lost if you close Thanal.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={retryFailures}>Try again</Button>
            <Button variant="outline" onClick={() => setConfirming(true)}>
              Discard
            </Button>
          </div>
          <ConfirmDialog
            open={confirming}
            onOpenChange={setConfirming}
            title="Discard the changes that were not saved?"
            confirmLabel="Discard"
            onConfirm={discardFailures}
          />
        </div>
      )}
    </div>
  );
}
