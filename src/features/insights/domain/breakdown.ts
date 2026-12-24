import { eachMonth, type LocalMonth, monthOf } from "@/lib/dates";
import type { Episode } from "../../episodes/domain/episode";
import type { Dose } from "../../medications/domain/medication";
import type { DateRange } from "./ranges";
import { type Tally, tally, within } from "./stats";

/** The same answers, for migraine and for the rest, and month by month. */
export type Breakdown = {
  all: Tally;
  migraine: Tally;
  other: Tally;
  /** Only months with an answer: a month without one says nothing. */
  months: { month: LocalMonth; tally: Tally }[];
};

export function breakdown(
  episodes: readonly Episode[],
  range: DateRange,
  idsOf: (e: Episode) => readonly string[],
): Breakdown {
  const list = episodes.filter((e) => within(e.startDate, range));
  return {
    all: tally(list, idsOf),
    migraine: tally(list.filter((e) => e.type === "migraine"), idsOf),
    other: tally(list.filter((e) => e.type !== "migraine"), idsOf),
    months: eachMonth(monthOf(range.from), monthOf(range.to))
      .map((month) => ({
        month,
        tally: tally(list.filter((e) => monthOf(e.startDate) === month), idsOf),
      }))
      .filter((m) => m.tally.answered > 0),
  };
}

export const countIn = ({ items }: Tally, id: string) =>
  items.find((item) => item.id === id)?.count ?? 0;

/** Which side was recorded, for each episode with a place. The four add up. */
export type Sides = { left: number; right: number; both: number; middle: number };

/** Left and right are the person's own. The whole head is both. */
export function sidesOf(episodes: readonly Episode[], range: DateRange): Sides {
  const sides: Sides = { left: 0, right: 0, both: 0, middle: 0 };
  for (const e of episodes) {
    if (!within(e.startDate, range) || e.painLocationIds.length === 0) continue;
    const whole = e.painLocationIds.includes("whole_head");
    const left = whole || e.painLocationIds.some((id) => id.endsWith("_left"));
    const right = whole || e.painLocationIds.some((id) => id.endsWith("_right"));
    sides[left && right ? "both" : left ? "left" : right ? "right" : "middle"] += 1;
  }
  return sides;
}

export type MedicationMonth = { month: LocalMonth; doses: number; days: number };

/** Months with a dose. The others are left out: no dose logged is not "none taken". */
export function medicationMonths(all: readonly Dose[], range: DateRange): MedicationMonth[] {
  const doses = all.filter((d) => within(d.takenDate, range));
  return eachMonth(monthOf(range.from), monthOf(range.to)).flatMap((month) => {
    const list = doses.filter((d) => monthOf(d.takenDate) === month);
    return list.length
      ? [{ month, doses: list.length, days: new Set(list.map((d) => d.takenDate)).size }]
      : [];
  });
}
