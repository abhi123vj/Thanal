"use client";

import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { ignoreSecondTap } from "@/features/episodes/components/second-tap";
import { useSavedText } from "@/features/records/components/sync-status";
import type { Dose } from "../domain/medication";
import { DoseForm } from "./dose-form";
import { useReturnFocus } from "./use-return-focus";

/**
 * Pass `dose` to edit one. Otherwise logs a new dose, linked to `episodeId`.
 * After closing, says for a moment what was saved, above the navigation.
 */
export function DoseSheet({
  open,
  onOpenChange,
  episodeId = null,
  dose,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  episodeId?: string | null;
  dose?: Dose;
}) {
  const formId = useId();
  const [done, setDone] = useState<{ id: string | null; text: string } | null>(null);
  const savedText = useSavedText(done?.id ?? null);
  useReturnFocus(open);
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(null), 8000);
    return () => clearTimeout(timer);
  }, [done]);
  return (
    <>
      <div
        role="status"
        className="pointer-events-none fixed inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-[38rem] rounded-xl border border-control bg-surface p-4 wrap-anywhere empty:hidden print:hidden"
      >
        {!open && done && `${done.text} ${savedText}`.trim()}
      </div>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          setDone(null);
          onOpenChange(next);
        }}
        title={dose ? "Edit dose" : "Log medication"}
        footer={
          <Button type="submit" form={formId} size="lg" className="w-full" onClick={ignoreSecondTap}>
            Save
          </Button>
        }
      >
        {/* Unmounted when closed, so every opening starts afresh. */}
        <DoseForm
          id={formId}
          episodeId={episodeId}
          dose={dose}
          onDone={(id, text) => {
            setDone({ id, text });
            onOpenChange(false);
          }}
        />
      </Sheet>
    </>
  );
}
