import { localTimeOf } from "@/lib/dates";
import { greeting } from "../domain/home";

/** The part of the day an episode ended in. It picks the card's colours (globals.css). */
export const skyAt = (at: Date, timeZone: string) => greeting(localTimeOf(at, timeZone));

/** How high the sun stands. */
const SUN_Y = { morning: 46, afternoon: 36, evening: 54 };

/**
 * The sun over the hills, or the moon at night, in the corner of a card with
 * data-sky. The hills run into the band below it. Decoration only; it moves
 * once (D-63).
 */
export function PassedScene({ sky }: { sky: ReturnType<typeof skyAt> }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 160 88"
      className="pointer-events-none absolute right-0 bottom-0 h-[5.5rem] w-40 print:hidden"
    >
      <g className="animate-rise" fill="var(--sky-orb)">
        {sky === "night" ? (
          <path d="M112 16A18 18 0 1 0 130 42A15 15 0 0 1 112 16Z" />
        ) : (
          <circle cx="116" cy={SUN_Y[sky]} r="17" />
        )}
      </g>
      <path d="M20 88C70 86 92 52 122 58S150 66 160 60V88Z" fill="var(--sky-hill)" />
      <path d="M0 88C60 88 100 74 160 76V88Z" fill="var(--sky-ground)" />
    </svg>
  );
}
