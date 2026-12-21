import "server-only";
import { z } from "zod";
import {
  type Coordinates,
  type Place,
  type Weather,
} from "@/features/weather/domain/weather";
import type { Locale } from "@/lib/i18n";
import { getEnv } from "./env";

/**
 * Home's weather (D-62). The browser asks this server and this server asks the
 * providers, so they never see the person's address on the internet, and the
 * page's Content Security Policy names no one new. Nothing here is logged.
 *
 * Weather and place search: Open-Meteo, no key needed (OPEN_METEO_API_KEY for
 * its paid service). The name of the town at a position: OpenStreetMap's
 * Nominatim, at most once a day for each rounded position.
 */

const TIMEOUT_MS = 5_000;
/** The weather changes slowly; providers update every 15 minutes. */
const WEATHER_SECONDS = 10 * 60;
const PLACE_SECONDS = 24 * 60 * 60;
// Nominatim asks every application to name itself.
const USER_AGENT = "Thanal/1.0 (migraine diary; weather place names)";

export class ProviderError extends Error {}

function openMeteo(service: "api" | "geocoding-api") {
  const key = getEnv().OPEN_METEO_API_KEY;
  return {
    host: key ? `https://customer-${service}.open-meteo.com` : `https://${service}.open-meteo.com`,
    key,
  };
}

async function getJson(url: URL, revalidate: number, headers?: HeadersInit): Promise<unknown> {
  const response = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(TIMEOUT_MS),
    next: { revalidate },
  }).catch(() => {
    throw new ProviderError("unreachable");
  });
  if (!response.ok) throw new ProviderError(`status ${response.status}`);
  return response.json();
}

const forecastSchema = z.object({
  current: z.object({
    temperature_2m: z.number(),
    apparent_temperature: z.number(),
    weather_code: z.number(),
    is_day: z.union([z.literal(0), z.literal(1)]),
  }),
});

export async function currentWeather(at: Coordinates): Promise<Omit<Weather, "place">> {
  const { host, key } = openMeteo("api");
  const url = new URL("/v1/forecast", host);
  url.searchParams.set("latitude", String(at.latitude));
  url.searchParams.set("longitude", String(at.longitude));
  url.searchParams.set("current", "temperature_2m,apparent_temperature,weather_code,is_day");
  url.searchParams.set("timezone", "auto");
  if (key) url.searchParams.set("apikey", key);
  const parsed = forecastSchema.safeParse(await getJson(url, WEATHER_SECONDS));
  if (!parsed.success) throw new ProviderError("unexpected forecast");
  const c = parsed.data.current;
  return {
    temperature: c.temperature_2m,
    feelsLike: c.apparent_temperature,
    code: c.weather_code,
    isDay: c.is_day === 1,
  };
}

const reverseSchema = z.object({
  name: z.string().optional(),
  address: z.record(z.string(), z.string()).optional(),
});

/** The town at a position, or null. Never throws: the weather matters more. */
export async function placeName(at: Coordinates, locale: Locale): Promise<string | null> {
  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("lat", String(at.latitude));
  url.searchParams.set("lon", String(at.longitude));
  // A town or city, not a street.
  url.searchParams.set("zoom", "10");
  url.searchParams.set("accept-language", locale);
  try {
    const parsed = reverseSchema.safeParse(
      await getJson(url, PLACE_SECONDS, { "User-Agent": USER_AGENT }),
    );
    if (!parsed.success) return null;
    const a = parsed.data.address ?? {};
    return (
      a.city ?? a.town ?? a.village ?? a.municipality ?? a.suburb ?? a.county ??
      a.state_district ?? parsed.data.name ?? null
    );
  } catch {
    return null;
  }
}

const searchSchema = z.object({
  results: z
    .array(
      z.object({
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        admin1: z.string().optional(),
        country: z.string().optional(),
      }),
    )
    .optional(),
});

export async function searchPlaces(query: string, locale: Locale): Promise<Place[]> {
  const { host, key } = openMeteo("geocoding-api");
  const url = new URL("/v1/search", host);
  url.searchParams.set("name", query);
  url.searchParams.set("count", "6");
  url.searchParams.set("language", locale);
  url.searchParams.set("format", "json");
  if (key) url.searchParams.set("apikey", key);
  const parsed = searchSchema.safeParse(await getJson(url, PLACE_SECONDS));
  if (!parsed.success) throw new ProviderError("unexpected search");
  return (parsed.data.results ?? []).map((r) => ({
    name: r.name.slice(0, 120),
    region: [r.admin1, r.country].filter(Boolean).join(", ").slice(0, 200) || null,
    latitude: r.latitude,
    longitude: r.longitude,
  }));
}
