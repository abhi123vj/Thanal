import {
  addDays,

  type LocalDate,
  localDateOf,
  localTimeOf,
  type LocalTime,
  toInstant,
} from "@/lib/dates";
import type { Text } from "@/lib/i18n";
import { lastCountedDay } from "../../episodes/domain/days";
import type { Episode } from "../../episodes/domain/episode";
import type { Dose, DoseFields, Medication } from "./medication";

type Taken = Pick<DoseFields, "takenAt" | "takenPrecision" | "takenDate">;

/** A time typed by the user. No time means the date is all that is known. */
export function takenOn(
  date: LocalDate,
  time: LocalTime | null,
  timeZone: string,
  approximate: boolean,
): Taken {
  return {
    // Local noon only places the dose in lists. It is never shown.
    takenAt: toInstant(date, time ?? "12:00", timeZone),
    takenPrecision: time ? (approximate ? "approximate" : "exact") : "dateOnly",
    takenDate: date,
  };
}

export function isInFuture(taken: Taken, timeZone: string, now: Date): boolean {
  return taken.takenPrecision === "dateOnly"
    ? taken.takenDate > localDateOf(now, timeZone)
    : taken.takenAt > now;
}

/** "20 December 2026, about 22:00", in the zone the dose was taken in. */
export function describeTaken(
  text: Text,
  d: Pick<DoseFields, "takenAt" | "takenPrecision" | "takenDate" | "timeZone">,
): string {
  const date = text.date(d.takenDate);
  if (d.takenPrecision === "dateOnly") return date;
  const time = text.time(localTimeOf(d.takenAt, d.timeZone));
  return `${date}, ${text.about(time, d.takenPrecision === "approximate")}`;
}

/** Medications to offer, most recently taken first, then the rest as given. */
export function medicationChoices(
  medications: readonly Medication[],
  doses: readonly Pick<Dose, "medicationId" | "takenAt">[],
): Medication[] {
  const last = new Map<string, number>();
  for (const { medicationId, takenAt } of doses) {
    last.set(medicationId, Math.max(takenAt.getTime(), last.get(medicationId) ?? 0));
  }
  return medications
    .filter((m) => !m.archived)
    .sort((a, b) => (last.get(b.id) ?? 0) - (last.get(a.id) ?? 0));
}

const plain = (name: string) => name.trim().toLocaleLowerCase();

export function findSameName(
  name: string,
  medications: readonly Medication[],
  exceptId?: string,
): Medication | undefined {
  return medications.find((m) => m.id !== exceptId && plain(m.name) === plain(name));
}

/**
 * Doses of this medication logged under another name or category, such as one
 * added as "for attacks" that is a preventive.
 */
export const dosesToCorrect = <D extends Pick<Dose, "medicationId" | "medicationName" | "category">>(
  doses: readonly D[],
  { id, name, category }: Pick<Medication, "id" | "name" | "category">,
): D[] =>
  doses.filter(
    (d) => d.medicationId === id && (d.medicationName !== name.trim() || d.category !== category),
  );

/** Episodes a dose on this day could belong to: that day's or the day before's. */
export function episodeChoices(episodes: readonly Episode[], date: LocalDate): Episode[] {
  return episodes
    .filter(
      (e) =>
        e.startDate <= date &&
        (e.status === "ongoing" || lastCountedDay(e) >= addDays(date, -1)),
    )
    .slice(0, 3);
}
