import { useEffect, useState } from "react";
import { type LocalDate, type LocalMonth, monthOf } from "@/lib/dates";
import { type Filters, NO_FILTERS } from "../domain/filter";
import { readToday } from "./use-today";

/** How many rows a list shows at first, and adds each time. */
export const STEP = 30;

export type HistoryState = {
  view: "calendar" | "list" | "medication";
  month: LocalMonth;
  day: LocalDate | null;
  filters: Filters;
  episodesShown: number;
  /** A logged name, or null for all. */
  medication: string | null;
  dosesShown: number;
};

/**
 * What was on screen when a record was opened, so that going back returns to
 * it. In memory only: dates and searches must not be in the address.
 */
let kept: { userId: string; state: HistoryState } | null = null;

export function useHistoryState(userId: string) {
  const [state, setState] = useState<HistoryState>(() => {
    if (kept?.userId === userId) return kept.state;
    const today = readToday();
    return {
      view: "calendar",
      month: monthOf(today),
      day: today,
      filters: NO_FILTERS,
      episodesShown: STEP,
      medication: null,
      dosesShown: STEP,
    };
  });
  useEffect(() => {
    kept = null;
  }, []);
  return {
    state,
    update: (change: Partial<HistoryState>) => setState((now) => ({ ...now, ...change })),
    keep: () => {
      kept = { userId, state };
    },
  };
}
