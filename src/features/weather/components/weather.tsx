"use client";

import { cn } from "cn";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudOff,
  CloudRain,
  CloudSnow,
  CloudSun,
  LocateFixed,
  MapPin,
  Moon,
  RotateCw,
  Sun,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { deviceTimeZone, localTimeOf } from "@/lib/dates";
import { fetchPlaces, type LocateProblem } from "../data/weather";
import {
  type Condition,
  condition,
  degrees,
  type Place,
  placeLabel,
  prefersFahrenheit,
  type Weather,
} from "../domain/weather";
import { useWeather } from "./use-weather";

/** Weather this old says when it was found. */
const SAY_TIME_AFTER_MS = 45 * 60_000;

const ICONS: Record<Condition, { day: typeof Sun; night: typeof Sun }> = {
  clear: { day: Sun, night: Moon },
  partlyCloudy: { day: CloudSun, night: CloudMoon },
  cloudy: { day: Cloud, night: Cloud },
  fog: { day: CloudFog, night: CloudFog },
  drizzle: { day: CloudDrizzle, night: CloudDrizzle },
  rain: { day: CloudRain, night: CloudRain },
  snow: { day: CloudSnow, night: CloudSnow },
  thunder: { day: CloudLightning, night: CloudLightning },
};
/** A fixed icon for each kind of weather, by day or night. */
export function WeatherIcon({ weather, className }: { weather: Weather; className?: string }) {
  const icons = ICONS[condition(weather.code)];
  return weather.isDay ? (
    <icons.day aria-hidden className={className} />
  ) : (
    <icons.night aria-hidden className={className} />
  );
}

const pill =
  "inline-flex min-h-11 max-w-full min-w-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-sunk px-3 text-base text-text outline-none transition-colors duration-150 hover:bg-secondary focus-visible:ring-[3px] focus-visible:ring-ring";

/**
 * The weather in Home's header (D-62): one pill that opens the place sheet.
 * `quiet` during an attack: what is set up still shows, but nothing is offered.
 * `askOnOpen`: asks for the location once, the first time it is shown here.
 */
export function WeatherPill({
  now,
  quiet = false,
  askOnOpen = false,
}: {
  now: Date;
  quiet?: boolean;
  askOnOpen?: boolean;
}) {
  const text = useText();
  const { t } = text;
  const weather = useWeather(text.locale);
  const { state } = weather;
  const [sheet, setSheet] = useState<{ open: boolean; problem: LocateProblem | null }>({
    open: false,
    problem: null,
  });
  const [fahrenheit] = useState(() => prefersFahrenheit(navigator.languages ?? []));
  const openSheet = (problem: LocateProblem | null = null) => setSheet({ open: true, problem });

  // Not during an attack, when a browser dialog would be one thing too many.
  const { askOnce } = weather;
  useEffect(() => {
    if (askOnOpen && !quiet) askOnce();
  }, [askOnOpen, quiet, askOnce]);

  // One button in every state, so the focus stays on it while it changes.
  // Named by its visible words, with a few for screen readers only (WCAG 2.5.3).
  let look: { children: React.ReactNode; onClick?: () => void; className?: string };
  switch (state.status) {
    case "off":
      if (quiet) return null;
      look = {
        className: "bg-transparent text-primary-strong hover:bg-sunk",
        onClick: async () => {
          const problem = await weather.locateMe();
          if (problem) openSheet(problem);
        },
        children: (
          <>
            <CloudSun aria-hidden className="size-5 shrink-0" />
            {t("weather.show")}
          </>
        ),
      };
      break;
    case "locating":
    case "loading":
      look = {
        className: "text-text-muted hover:bg-sunk",
        children: (
          <>
            <CloudSun aria-hidden className="size-5 shrink-0 opacity-60" />
            {t("weather.finding")}
          </>
        ),
      };
      break;
    case "denied":
      look = {
        onClick: () => openSheet("denied"),
        children: (
          <>
            <MapPin aria-hidden className="size-5 shrink-0 text-text-muted" />
            <span aria-hidden>{t("weather.locationOff")}</span>
            <span aria-hidden className="text-text-muted">·</span>
            <span aria-hidden className="text-primary-strong">{t("weather.choosePlace")}</span>
            <span className="sr-only">
              {t("weather.locationOff")}. {t("weather.choosePlace")}
            </span>
          </>
        ),
      };
      break;
    case "error":
      look = {
        onClick: () => openSheet(),
        children: (
          <>
            <CloudOff aria-hidden className="size-5 shrink-0 text-text-muted" />
            {t("weather.unavailable")}
          </>
        ),
      };
      break;
    case "ready": {
      const temperature = t("weather.degrees", {
        value: text.number(degrees(state.weather.temperature, fahrenheit)),
      });
      const conditionText = t(`weather.conditions.${condition(state.weather.code)}`);
      const old = now.getTime() - state.at > SAY_TIME_AFTER_MS;
      const time = old ? text.time(localTimeOf(new Date(state.at), deviceTimeZone())) : null;
      const said = { temperature, condition: conditionText };
      look = {
        onClick: () => openSheet(),
        children: (
          <>
            <WeatherIcon weather={state.weather} className="size-5 shrink-0 text-primary-strong" />
            <span aria-hidden className="font-semibold tabular-nums">{temperature}</span>
            <span aria-hidden>{conditionText}</span>
            {state.place && (
              <span aria-hidden className="min-w-0 truncate text-text-muted">· {state.place}</span>
            )}
            {time && (
              <span aria-hidden className="shrink-0 text-sm text-text-muted">
                {t("weather.asOf", { time })}
              </span>
            )}
            {/* One sentence that holds the words shown, in their order. */}
            <span className="sr-only">
              {state.place
                ? t("weather.button", { ...said, place: state.place })
                : t("weather.buttonNoPlace", said)}
              {time && ` ${t("weather.asOf", { time })}`}. {t("weather.changePlace")}
            </span>
          </>
        ),
      };
    }
  }
  const busy = !look.onClick;

  return (
    <>
      <button
        type="button"
        className={cn(pill, look.className)}
        aria-haspopup={look.onClick && state.status !== "off" ? "dialog" : undefined}
        aria-disabled={busy || undefined}
        aria-live={busy ? "polite" : undefined}
        onClick={look.onClick}
      >
        {look.children}
      </button>
      <PlaceSheet
        open={sheet.open}
        problem={sheet.problem}
        onOpenChange={(open) => setSheet({ open, problem: open ? sheet.problem : null })}
        weather={weather}
      />
    </>
  );
}

function PlaceSheet({
  open,
  problem: given,
  onOpenChange,
  weather,
}: {
  open: boolean;
  problem: LocateProblem | null;
  onOpenChange: (open: boolean) => void;
  weather: ReturnType<typeof useWeather>;
}) {
  const text = useText();
  const { t } = text;
  const { state, choice } = weather;
  const [problem, setProblem] = useState<LocateProblem | null>(null);
  const [locating, setLocating] = useState(false);
  const shownProblem = problem ?? given;
  const close = () => {
    setProblem(null);
    onOpenChange(false);
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) setProblem(null);
        onOpenChange(next);
      }}
      title={t("weather.sheet.title")}
      description={t("weather.sheet.description")}
      footer={
        choice && (
          <Button
            variant="ghost"
            className="w-full"
            onClick={() => {
              weather.stop();
              close();
            }}
          >
            {t("weather.sheet.stop")}
          </Button>
        )
      }
    >
      <div className="space-y-4">
        {shownProblem && (
          <p role="alert" className="rounded-xl bg-info p-3">
            {t(`weather.sheet.${shownProblem}`)}
          </p>
        )}
        {state.status === "ready" && state.place && !shownProblem && (
          <p className="text-text-muted">{t("weather.sheet.showing", { place: state.place })}</p>
        )}
        {state.status === "error" && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-info p-3">
            <span>{t("weather.unavailable")}</span>
            <Button variant="outline" onClick={weather.retry}>
              <RotateCw aria-hidden />
              {t("common.tryAgain")}
            </Button>
          </div>
        )}
        <Button
          variant="outline"
          size="lg"
          className="w-full"
          disabled={locating}
          onClick={async () => {
            setLocating(true);
            const found = await weather.locateMe();
            setLocating(false);
            if (found === null) close();
            else setProblem(found);
          }}
        >
          <LocateFixed aria-hidden className="text-primary-strong" />
          {locating ? t("weather.sheet.locating") : t("weather.sheet.useMyLocation")}
        </Button>
        <PlaceSearch
          onPick={(place) => {
            weather.choosePlace(place);
            close();
          }}
        />
      </div>
    </Sheet>
  );
}

type Search =
  | { status: "idle" }
  | { status: "searching" }
  | { status: "done"; places: Place[] }
  | { status: "failed" };

/** Results come as the name is typed, after a short pause. */
function PlaceSearch({ onPick }: { onPick: (place: Place) => void }) {
  const text = useText();
  const { t } = text;
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<Search>({ status: "idle" });
  const [attempt, setAttempt] = useState(0);
  const trimmed = query.trim();
  const ready = trimmed.length >= 2;
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      controller.current?.abort();
      const abort = (controller.current = new AbortController());
      setSearch({ status: "searching" });
      fetchPlaces(trimmed, text.locale, abort.signal).then(
        (places) => setSearch({ status: "done", places }),
        () => {
          if (!abort.signal.aborted) setSearch({ status: "failed" });
        },
      );
    }, 400);
    return () => clearTimeout(timer);
  }, [ready, trimmed, text.locale, attempt]);
  useEffect(() => () => controller.current?.abort(), []);

  return (
    <div>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          setAttempt(attempt + 1);
        }}
      >
        <Field label={t("weather.sheet.search")}>
          {(props) => (
            <input
              {...props}
              type="search"
              autoComplete="address-level2"
              enterKeyHint="search"
              maxLength={80}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          )}
        </Field>
      </form>
      <div aria-live="polite">
        {ready && search.status === "searching" && (
          <p className="text-text-muted">{t("weather.sheet.searching")}</p>
        )}
        {ready && search.status === "failed" && (
          <p className="text-danger">{t("weather.sheet.searchFailed")}</p>
        )}
        {ready && search.status === "done" && search.places.length === 0 && (
          <p className="text-text-muted">{t("weather.sheet.noResults")}</p>
        )}
      </div>
      {ready && search.status === "done" && search.places.length > 0 && (
        <ul className="divide-y divide-border">
          {search.places.map((place) => (
            <li key={`${place.latitude},${place.longitude}`}>
              <button
                type="button"
                className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 py-2 text-left outline-none hover:bg-primary-soft focus-visible:ring-[3px] focus-visible:ring-ring"
                aria-label={placeLabel(place)}
                onClick={() => onPick(place)}
              >
                <MapPin aria-hidden className="size-5 shrink-0 text-primary-strong" />
                <span className="min-w-0">
                  <span className="block font-medium">{place.name}</span>
                  {place.region && (
                    <span className="block text-sm text-text-muted">{place.region}</span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
