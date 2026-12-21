"use client";

import { useEffect, useId, useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { ignoreSecondTap } from "@/features/episodes/components/second-tap";
import { useSavedText } from "@/features/records/components/sync-status";
import { describeTaken } from "../domain/doses";
import type { Dose } from "../domain/medication";
import { DoseForm, type DoseResult } from "./dose-form";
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
  const text = useText();
  const { t } = text;
  const [done, setDone] = useState<DoseResult | null>(null);
  const savedText = useSavedText(done?.id ?? null);
  const describe = ({ change, logged }: DoseResult) =>
    logged
      ? t("medication.doseLogged", {
          name: logged.medicationName,
          when: describeTaken(text, logged),
        })
      : t(change === "deleted" ? "medication.doseDeleted" : "medication.doseUpdated");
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
        {!open && done && `${describe(done)} ${savedText}`.trim()}
      </div>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          setDone(null);
          onOpenChange(next);
        }}
        title={t(dose ? "medication.editDose" : "home.logMedication")}
        footer={
          <Button type="submit" form={formId} size="lg" className="w-full" onClick={ignoreSecondTap}>
            {t("common.save")}
          </Button>
        }
      >
        {/* Unmounted when closed, so every opening starts afresh. */}
        <DoseForm
          id={formId}
          episodeId={episodeId}
          dose={dose}
          onDone={(result) => {
            setDone(result);
            onOpenChange(false);
          }}
        />
      </Sheet>
    </>
  );
}
