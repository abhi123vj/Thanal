"use client";

import { Sheet } from "@/components/ui/sheet";
import type { Dose } from "../domain/medication";

/** Pass `dose` to edit one. Otherwise logs a new dose, linked to `episodeId`. */
export function DoseSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  episodeId?: string | null;
  dose?: Dose;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Log medication">
      Not built yet
    </Sheet>
  );
}
