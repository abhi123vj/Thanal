import { useSyncExternalStore } from "react";
import { deviceTimeZone, type LocalDate, localDateOf } from "@/lib/dates";

function watch(onChange: () => void) {
  const timer = setInterval(onChange, 60_000);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}
export const readToday = (): LocalDate => localDateOf(new Date(), deviceTimeZone());

/** Today, also after midnight on a page left open. */
export const useToday = () => useSyncExternalStore(watch, readToday, readToday);
