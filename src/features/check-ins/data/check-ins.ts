import { commit } from "@/lib/firebase/records";
import type { LocalDate } from "@/lib/dates";
import { type CheckIn, type CheckInAnswers, checkInFieldsSchema } from "../domain/check-in";

const path = (userId: string, date: LocalDate) => `users/${userId}/checkIns/${date}`;

/**
 * Saves the answers just given, and never waits for the network. A day this
 * device has not seen is merged, because another device may have checked in
 * on it too: each keeps the answers the other added (D-41).
 */
export function saveCheckIn(
  userId: string,
  current: CheckIn | undefined,
  date: LocalDate,
  timeZone: string,
  changes: Partial<CheckInAnswers>,
): void {
  if (current) {
    checkInFieldsSchema.parse({ ...current, ...changes });
    commit([{ kind: "update", path: path(userId, date), data: changes }]);
    return;
  }
  checkInFieldsSchema.parse({ date, timeZone, ...changes });
  commit([{ kind: "merge", path: path(userId, date), data: { date, timeZone, ...changes } }]);
}

export function deleteCheckIn(userId: string, date: LocalDate): void {
  commit([{ kind: "delete", path: path(userId, date) }]);
}
