import { z } from "zod";

/**
 * Home's weather (D-62). Coordinates are rounded to two decimals, about a
 * kilometre, before they leave the device: enough for the weather, and the
 * same for everyone nearby, so the server's cache serves them all.
 */
export const roundCoordinate = (value: number) => Math.round(value * 100) / 100;

// A missing value must fail, not become 0.
const present = (v: unknown) => (v === null || v === "" ? undefined : v);
export const coordinatesSchema = z.object({
  latitude: z.preprocess(present, z.coerce.number().min(-90).max(90)).transform(roundCoordinate),
  longitude: z.preprocess(present, z.coerce.number().min(-180).max(180)).transform(roundCoordinate),
});
export type Coordinates = z.infer<typeof coordinatesSchema>;

export const placeSchema = z.object({
  name: z.string().min(1).max(120),
  /** "Kerala, India". Null when the provider gives neither. */
  region: z.string().max(200).nullable(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
export type Place = z.infer<typeof placeSchema>;

export const weatherSchema = z.object({
  /** Degrees Celsius. */
  temperature: z.number(),
  feelsLike: z.number(),
  /** A WMO weather code, as Open-Meteo gives it. */
  code: z.number().int(),
  isDay: z.boolean(),
  /** The town at the coordinates, when they came from the device. */
  place: z.string().nullable(),
});
export type Weather = z.infer<typeof weatherSchema>;

export const CONDITIONS = [
  "clear", "partlyCloudy", "cloudy", "fog", "drizzle", "rain", "snow", "thunder",
] as const;
export type Condition = (typeof CONDITIONS)[number];

/** WMO 4677 codes, grouped into what people would say. */
export function condition(code: number): Condition {
  if (code <= 1) return "clear";
  if (code === 2) return "partlyCloudy";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "thunder";
  return "cloudy";
}

/** Where people read Fahrenheit. Everyone else reads Celsius. */
const FAHRENHEIT_REGIONS = new Set(["US", "LR", "MM", "BS", "BZ", "KY", "PW", "FM", "MH"]);
export function prefersFahrenheit(languages: readonly string[]): boolean {
  const region = languages[0]?.split(/[-_]/)[1]?.toUpperCase();
  return region !== undefined && FAHRENHEIT_REGIONS.has(region);
}

/** Whole degrees, in the unit people read. */
export const degrees = (celsius: number, fahrenheit: boolean) =>
  Math.round(fahrenheit ? (celsius * 9) / 5 + 32 : celsius);

/** "Kochi, Kerala, India" → the first part people need to recognise a result. */
export const placeLabel = (place: Place) =>
  place.region ? `${place.name}, ${place.region}` : place.name;
