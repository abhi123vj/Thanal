import { eachMonth, type LocalDate, type LocalMonth, monthOf } from "@/lib/dates";
import { durationOf, type Episode } from "../../episodes/domain/episode";
import type { DateRange } from "./ranges";
import { average, MIN_FOR_AVERAGE, within } from "./stats";

/** How many episodes, split as in every chart: migraine, and headache or "not sure". */
export type Split = { migraine: number; other: number };
export const totalOf = ({ migraine, other }: Split) => migraine + other;

const splitOf = (episodes: readonly Episode[]): Split => {
  const migraine = episodes.filter((e) => e.type === "migraine").length;
  return { migraine, other: episodes.length - migraine };
};

const startingIn = (all: readonly Episode[], range: DateRange) =>
  all.filter((e) => within(e.startDate, range));

type Summary = { count: number; average: number | null };

export type SeverityMonth = {
  month: LocalMonth;
  episodes: number;
  /** With a severity. The average needs MIN_FOR_AVERAGE of them. */
  count: number;
  average: number | null;
  max: number | null;
};

/**
 * One value an episode: its worst pain. Pain noted in timed updates is not
 * counted again here (D-60), and neither is a value ever averaged over time.
 */
export type SeveritySpread = Summary & {
  episodes: number;
  max: number | null;
  /** Always 11, for 0 to 10. */
  scores: ({ score: number } & Split)[];
  types: { migraine: Summary; other: Summary };
  /** Months in which an episode started. */
  months: SeverityMonth[];
};

export function severitySpread(all: readonly Episode[], range: DateRange): SeveritySpread {
  const episodes = startingIn(all, range);
  const valuesOf = (list: readonly Episode[]) => list.flatMap((e) => e.painPeak ?? []);
  const summary = (list: readonly Episode[]) => {
    const values = valuesOf(list);
    return { count: values.length, average: average(values) };
  };
  const highest = (list: readonly Episode[]) => {
    const values = valuesOf(list);
    return values.length ? Math.max(...values) : null;
  };
  return {
    ...summary(episodes),
    episodes: episodes.length,
    max: highest(episodes),
    scores: Array.from({ length: 11 }, (_, score) => ({
      score,
      ...splitOf(episodes.filter((e) => e.painPeak === score)),
    })),
    types: {
      migraine: summary(episodes.filter((e) => e.type === "migraine")),
      other: summary(episodes.filter((e) => e.type !== "migraine")),
    },
    months: eachMonth(monthOf(range.from), monthOf(range.to)).flatMap((month) => {
      const list = episodes.filter((e) => monthOf(e.startDate) === month);
      return list.length
        ? [{ month, episodes: list.length, ...summary(list), max: highest(list) }]
        : [];
    }),
  };
}

const HOUR = 3_600_000;
/** Each starts at `from` and ends just before the next. */
export const DURATION_BANDS = [
  { id: "under1", from: 0 },
  { id: "from1", from: HOUR },
  { id: "from4", from: 4 * HOUR },
  { id: "from12", from: 12 * HOUR },
  { id: "from24", from: 24 * HOUR },
] as const;
export type DurationBand = (typeof DURATION_BANDS)[number]["id"];

export type DurationSpread = {
  episodes: number;
  /** With both times known. Everything below is about these. */
  count: number;
  averageMs: number | null;
  medianMs: number | null;
  longest: { ms: number; date: LocalDate } | null;
  bands: ({ id: DurationBand } & Split)[];
  /** Why the others are left out. Each episode is in one of them. */
  leftOut: { ongoing: number; endUnknown: number; dateOnly: number };
};

function median(values: readonly number[]): number | null {
  if (values.length < MIN_FOR_AVERAGE) return null;
  const sorted = values.toSorted((a, b) => a - b);
  const middle = sorted.length >> 1;
  const upper = sorted[middle] ?? 0;
  return sorted.length % 2 ? upper : ((sorted[middle - 1] ?? 0) + upper) / 2;
}

export function durationSpread(all: readonly Episode[], range: DateRange): DurationSpread {
  const episodes = startingIn(all, range);
  const known = episodes.flatMap((e) => {
    const ms = durationOf(e);
    return ms === null ? [] : [{ e, ms }];
  });
  const values = known.map(({ ms }) => ms);
  const open = episodes.filter((e) => e.status === "ongoing").length;
  const endUnknown = episodes.filter((e) => e.status === "ended" && !e.endDate).length;
  return {
    episodes: episodes.length,
    count: known.length,
    averageMs: average(values),
    medianMs: median(values),
    longest: known.reduce<DurationSpread["longest"]>(
      (most, { e, ms }) => (most === null || ms > most.ms ? { ms, date: e.startDate } : most),
      null,
    ),
    bands: DURATION_BANDS.map(({ id, from }, i) => {
      const to = DURATION_BANDS[i + 1]?.from ?? Infinity;
      return { id, ...splitOf(known.filter(({ ms }) => from <= ms && ms < to).map(({ e }) => e)) };
    }),
    leftOut: {
      ongoing: open,
      endUnknown,
      dateOnly: episodes.length - known.length - open - endUnknown,
    },
  };
}
