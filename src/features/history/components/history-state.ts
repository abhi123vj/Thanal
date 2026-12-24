import { useEffect, useState } from "react";
import { type DateRange, type Recent, recentRange } from "@/features/insights/domain/ranges";
import type { Category } from "@/features/medications/domain/medication";
import { type LocalDate, type LocalMonth, monthOf } from "@/lib/dates";
import { type Filters, NO_FILTERS, type Sort } from "../domain/filter";
import { readToday } from "./use-today";

/** How many rows a list shows at first, and adds each time. */
export const STEP = 30;

export type HistoryState = {
  view: "calendar" | "list" | "medication";
  /** Dates of the summary only. null: the person's own, in `ownRange`. */
  recent: Recent | null;
  ownRange: DateRange;
  month: LocalMonth;
  day: LocalDate | null;
  filters: Filters;
  sort: Sort;
  episodesShown: number;
  /** A logged name, or null for all. */
  medication: string | null;
  category: Category | null;
  dosesFrom: LocalDate | null;
  dosesTo: LocalDate | null;
  dosesShown: number;
};

/**
 * What was on screen when a record was opened, so that going back returns to
 * it. In memory only: dates and searches must not be in the address.
 */
let kept: { userId: string; state: HistoryState } | null = null;

const initialState = (day: LocalDate): HistoryState => ({
  view: "calendar",
  recent: "30days",
  ownRange: recentRange("30days", readToday()),
  month: monthOf(day),
  day,
  filters: NO_FILTERS,
  sort: "newest",
  episodesShown: STEP,
  medication: null,
  category: null,
  dosesFrom: null,
  dosesTo: null,
  dosesShown: STEP,
});

/** Call just before going to History, to open it on one day. */
export function openHistoryOn(userId: string, day: LocalDate) {
  kept = { userId, state: initialState(day) };
}

export function useHistoryState(userId: string) {
  const [state, setState] = useState<HistoryState>(() => {
    if (kept?.userId === userId) return kept.state;
    return initialState(readToday());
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
