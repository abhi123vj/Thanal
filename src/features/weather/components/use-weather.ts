"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";
import {
  choiceCoordinates,
  fetchWeather,
  type LastWeather,
  locate,
  LocateError,
  type LocateProblem,
  locationPermission,
  markAsked,
  readChoice,
  readLast,
  saveChoice,
  saveLast,
  wasAsked,
  type WeatherChoice,
  weatherKey,
} from "../data/weather";
import type { Place, Weather } from "../domain/weather";

/** Asked again after this. Providers update every 15 minutes. */
export const FRESH_MS = 15 * 60_000;
/** Older weather is not shown, even offline. */
const SHOW_FOR_MS = 6 * 60 * 60_000;

export type WeatherState =
  /** Nothing chosen yet, or the person stopped it. */
  | { status: "off" }
  | { status: "locating" }
  | { status: "loading" }
  | { status: "ready"; weather: Weather; place: string | null; at: number }
  /** Permission was withdrawn since the device's position was chosen. */
  | { status: "denied" }
  | { status: "error" };

/**
 * Home's weather (D-62). Nothing is asked of the network until the person has
 * chosen a place or allowed their location. Home asks for it once by itself.
 */
export function useWeather(locale: Locale) {
  // Home is drawn only in the browser, after the session is known.
  const [choice, setChoice] = useState<WeatherChoice | null>(readChoice);
  const [state, setState] = useState<WeatherState>(() =>
    choice ? { status: "loading" } : { status: "off" },
  );
  // Only the newest request may change what is shown.
  const latest = useRef(0);
  const shown = useRef<LastWeather | null>(null);
  const chosen = useRef(choice);
  const remember = useCallback((c: WeatherChoice | null) => {
    chosen.current = c;
    saveChoice(c);
    setChoice(c);
  }, []);

  const show = useCallback((last: LastWeather, c: WeatherChoice) => {
    shown.current = last;
    setState({
      status: "ready",
      weather: last.weather,
      place: c.kind === "manual" ? c.place.name : last.weather.place,
      at: last.at,
    });
  }, []);

  const load = useCallback(
    async (c: WeatherChoice, { force = false, fresh = false } = {}) => {
      const id = ++latest.current;
      const current = () => id === latest.current;
      let at = choiceCoordinates(c);
      const last = readLast(weatherKey(at, locale));
      const usable = last && Date.now() - last.at < SHOW_FOR_MS ? last : null;
      if (usable) show(usable, c);
      else setState({ status: "loading" });
      if (!force && last && Date.now() - last.at < FRESH_MS) return;

      // The device may have moved. Asked again only when no one has to answer.
      // `fresh`: the position was found a moment ago.
      if (c.kind === "device" && !fresh) {
        const permission = await locationPermission();
        if (!current()) return;
        if (permission === "denied") {
          remember(null);
          setState({ status: "denied" });
          return;
        }
        if (permission === "granted") {
          try {
            at = await locate();
          } catch (error) {
            if (!current()) return;
            if (error instanceof LocateError && error.problem === "denied") {
              remember(null);
              setState({ status: "denied" });
              return;
            }
            // Unavailable: the last known position will do.
          }
          if (!current()) return;
          if (at.latitude !== c.latitude || at.longitude !== c.longitude) {
            c = { kind: "device", ...at };
            remember(c);
          }
          if (!usable) setState({ status: "loading" });
        }
      }

      try {
        const weather = await fetchWeather(at, locale, c.kind === "device");
        if (!current()) return;
        const next = { key: weatherKey(at, locale), at: Date.now(), weather };
        saveLast(next);
        show(next, c);
      } catch {
        if (!current()) return;
        if (!usable) setState({ status: "error" });
      }
    },
    [locale, remember, show],
  );

  // What was chosen on an earlier visit, and again when the language changes,
  // since the town's name is in it. A new choice loads by itself.
  useEffect(() => {
    if (chosen.current) void load(chosen.current);
  }, [load]);

  // Kept current while Home is open, and on return to it.
  useEffect(() => {
    if (!choice) return;
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      const age = shown.current ? Date.now() - shown.current.at : Infinity;
      if (age >= FRESH_MS) void load(choice);
    };
    const timer = setInterval(refresh, FRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [choice, load]);

  /**
   * Call from a tap, or from `askOnce`: it may ask for permission. Resolves
   * with what went wrong. `quietly`: a refusal leaves the weather off.
   */
  const locateMe = useCallback(
    async ({ quietly = false } = {}): Promise<LocateProblem | null> => {
      const id = ++latest.current;
      setState({ status: "locating" });
      try {
        const at = await locate();
        const next: WeatherChoice = { kind: "device", ...at };
        remember(next);
        await load(next, { force: true, fresh: true });
        return null;
      } catch (error) {
        const problem = error instanceof LocateError ? error.problem : "unavailable";
        if (id === latest.current) {
          // Back to what was shown before, if anything.
          if (chosen.current && shown.current) show(shown.current, chosen.current);
          else setState(problem === "denied" && !quietly ? { status: "denied" } : { status: "off" });
        }
        return problem;
      }
    },
    [load, remember, show],
  );

  /** Home's one question when it first opens on this device, if nothing is set up. */
  const askOnce = useCallback(() => {
    if (chosen.current || wasAsked()) return;
    markAsked();
    void locateMe({ quietly: true });
  }, [locateMe]);

  return {
    state,
    choice,
    locateMe,
    askOnce,
    choosePlace(place: Place) {
      const next: WeatherChoice = { kind: "manual", place };
      remember(next);
      void load(next, { force: true });
    },
    retry() {
      if (chosen.current) void load(chosen.current, { force: true });
    },
    stop() {
      latest.current++;
      shown.current = null;
      remember(null);
      setState({ status: "off" });
    },
  };
}
