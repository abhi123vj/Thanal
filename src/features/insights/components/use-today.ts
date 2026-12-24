import { useSyncExternalStore } from "react";
import { deviceTimeZone, type LocalDate, localDateOf } from "@/lib/dates";

function watchReturn(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}
const today = () => localDateOf(new Date(), deviceTimeZone());

/** The local date, corrected when someone returns to a page left open overnight. */
export const useToday = (): LocalDate => useSyncExternalStore(watchReturn, today, today);
