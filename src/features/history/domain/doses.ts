import { type LocalDate, type LocalMonth, monthOf } from "@/lib/dates";

/** Names as they were logged, so a renamed medication appears under both. */
export const loggedNames = (doses: readonly { medicationName: string }[]): string[] =>
  [...new Set(doses.map((d) => d.medicationName))].sort((a, b) => a.localeCompare(b));

/** Keeps the order given. A month appears once, even if zones put a day out of order. */
export function groupByMonth<D extends { takenDate: LocalDate }>(
  doses: readonly D[],
): { month: LocalMonth; doses: D[] }[] {
  const groups = new Map<LocalMonth, D[]>();
  for (const dose of doses) {
    const month = monthOf(dose.takenDate);
    const group = groups.get(month);
    if (group) group.push(dose);
    else groups.set(month, [dose]);
  }
  return [...groups].map(([month, inMonth]) => ({ month, doses: inMonth }));
}
