import { z } from "zod";
import type { Locale } from "@/lib/i18n";
import {
  type Coordinates,
  type Place,
  placeSchema,
  roundCoordinate,
  type Weather,
  weatherSchema,
} from "../domain/weather";

/**
 * Where Home's weather is for (D-62). Kept on this device only, under a
 * "thanal:" key, so signing out clears it (session.ts).
 *   device: the device's position, rounded, as last found.
 *   manual: a town the person chose.
 */
const choiceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("device"), latitude: z.number(), longitude: z.number() }),
  z.object({ kind: z.literal("manual"), place: placeSchema }),
]);
export type WeatherChoice = z.infer<typeof choiceSchema>;

const CHOICE_KEY = "thanal:weather-place";
const LAST_KEY = "thanal:weather-last";
/** Home has asked for the location once on this device, or a choice was made. */
const ASKED_KEY = "thanal:weather-asked";

function read<T>(key: string, schema: z.ZodType<T>): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? null : (schema.safeParse(JSON.parse(raw)).data ?? null);
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is blocked: the choice lasts until the page closes.
  }
}

export const readChoice = () => read(CHOICE_KEY, choiceSchema);
export function saveChoice(choice: WeatherChoice | null) {
  write(CHOICE_KEY, choice);
  if (choice === null) write(LAST_KEY, null);
  // Any choice, stopping included, means Home never asks by itself.
  markAsked();
}

export const wasAsked = () => read(ASKED_KEY, z.literal(true)) === true;
export const markAsked = () => write(ASKED_KEY, true);

export const choiceCoordinates = (choice: WeatherChoice): Coordinates =>
  choice.kind === "manual" ? choice.place : choice;

// --- The last weather shown, so a reload or a short time offline shows it at once ---

const lastSchema = z.object({ key: z.string(), at: z.number(), weather: weatherSchema });
export type LastWeather = z.infer<typeof lastSchema>;

export const weatherKey = (at: Coordinates, locale: Locale) =>
  `${roundCoordinate(at.latitude)},${roundCoordinate(at.longitude)},${locale}`;

export function readLast(key: string): LastWeather | null {
  const last = read(LAST_KEY, lastSchema);
  return last?.key === key ? last : null;
}
export const saveLast = (last: LastWeather) => write(LAST_KEY, last);

// --- The device's position ---

export type LocateProblem = "denied" | "unavailable";

export class LocateError extends Error {
  constructor(readonly problem: LocateProblem) {
    super(problem);
  }
}

/** "granted" lets Home refresh the position without asking anyone. */
export async function locationPermission(): Promise<PermissionState | "unknown"> {
  try {
    return (await navigator.permissions.query({ name: "geolocation" })).state;
  } catch {
    return "unknown";
  }
}

/** May ask the person, so call it from a tap unless permission is granted. */
export function locate(): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new LocateError("unavailable"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          latitude: roundCoordinate(coords.latitude),
          longitude: roundCoordinate(coords.longitude),
        }),
      (error) =>
        reject(new LocateError(error.code === error.PERMISSION_DENIED ? "denied" : "unavailable")),
      // A town is enough: no GPS, and a position from the last half hour will do.
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 30 * 60_000 },
    );
  });
}

// --- This server's weather routes ---

export async function fetchWeather(
  at: Coordinates,
  locale: Locale,
  named: boolean,
  signal?: AbortSignal,
): Promise<Weather> {
  const params = new URLSearchParams({
    lat: String(roundCoordinate(at.latitude)),
    lon: String(roundCoordinate(at.longitude)),
    lang: locale,
  });
  if (named) params.set("named", "1");
  const response = await fetch(`/api/weather?${params}`, { signal });
  if (!response.ok) throw new Error(`weather ${response.status}`);
  return weatherSchema.parse(await response.json());
}

export async function fetchPlaces(
  query: string,
  locale: Locale,
  signal?: AbortSignal,
): Promise<Place[]> {
  const params = new URLSearchParams({ q: query, lang: locale });
  const response = await fetch(`/api/weather/places?${params}`, { signal });
  if (!response.ok) throw new Error(`places ${response.status}`);
  return z.object({ places: z.array(placeSchema) }).parse(await response.json()).places;
}
