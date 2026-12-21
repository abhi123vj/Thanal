"use client";

import { cn } from "cn";
import { Check } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useState } from "react";
import { useText } from "@/components/text-provider";
import { HeadPreview } from "@/features/episodes/components/head-figure";
import { PROFILE_HEIGHT, PROFILE_PLACES, PROFILE_WIDTH, type ProfilePlace, ProfileHead } from "./profile-head";

type PlaceId = ProfilePlace["id"];

/**
 * The hero's drawing, which can be tried: each hotspot is a real toggle button
 * with the place's name, and the example record beside it lists what is marked,
 * as the app would. Nothing is kept.
 */
export function WhereItHurts() {
  const text = useText();
  const { t } = text;
  const [marked, setMarked] = useState<readonly PlaceId[]>(["temple_right", "eye_right"]);
  const [focus, setFocus] = useState<PlaceId | null>("temple_right");
  const toggle = (id: PlaceId) => {
    setMarked(marked.includes(id) ? marked.filter((p) => p !== id) : [...marked, id]);
    setFocus(id);
  };
  const markedSet = new Set(marked);
  const name = (id: string) => t(`labels.location.${id as PlaceId}`);

  return (
    <section aria-label={t("landing.map.label")} className="relative mx-auto w-full max-w-[34rem]">
      <p className="mb-3 text-center text-sm text-text-muted">{t("landing.map.hint")}</p>
      <div className="relative" style={{ aspectRatio: `${PROFILE_WIDTH} / ${PROFILE_HEIGHT}` }}>
        <ProfileHead marked={markedSet} className="absolute inset-0 size-full" />
        <ul className="absolute inset-0">
          {PROFILE_PLACES.map((place) => {
            const on = markedSet.has(place.id);
            return (
              <li
                key={place.id}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${(place.x / PROFILE_WIDTH) * 100}%`, top: `${(place.y / PROFILE_HEIGHT) * 100}%` }}
              >
                <button
                  type="button"
                  aria-pressed={on}
                  aria-label={name(place.id)}
                  title={name(place.id)}
                  onClick={() => toggle(place.id)}
                  onFocus={() => setFocus(place.id)}
                  onMouseEnter={() => setFocus(place.id)}
                  className="group relative flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                >
                  {!on && (
                    <span aria-hidden className="animate-breathe absolute inset-2 rounded-full border border-primary-strong" />
                  )}
                  <span
                    aria-hidden
                    className={cn(
                      "flex items-center justify-center rounded-full border transition-[width,height,background-color] duration-200",
                      on
                        ? "size-6 border-migraine bg-migraine text-on-brand"
                        : "size-3.5 border-primary-strong bg-surface group-hover:size-5",
                    )}
                  >
                    {on && <Check className="size-3.5" strokeWidth={3} />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <Record marked={marked} focus={focus} name={name} />
      <p className="mt-3 text-sm text-text-muted">{t("landing.map.side")}</p>
    </section>
  );
}

/** A piece of the app: the record as it would read, with the place just tapped. */
function Record({
  marked,
  focus,
  name,
}: {
  marked: readonly PlaceId[];
  focus: PlaceId | null;
  name: (id: string) => string;
}) {
  const text = useText();
  const { t } = text;
  return (
    <figure className="relative z-10 -mt-6 w-full max-w-[21rem] sm:-mt-28 lg:-ml-16 rounded-2xl border border-border bg-surface p-4 shadow-soft sm:-mt-16 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wide text-text-muted uppercase [:lang(ml)_&]:normal-case">
            {t("landing.map.record")}
          </p>
          <p className="mt-1 font-semibold">{t("landing.map.heading", { time: text.time("14:32") })}</p>
          <p className="text-sm text-text-muted">
            {t("labels.severity.named", { value: 6, word: t("labels.severity.moderate") })}
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-sm">
          <Check aria-hidden className="size-3.5" /> {t("landing.map.saved")}
        </span>
      </div>
      <div className="mt-4 flex items-start gap-3 border-t border-border pt-4">
        <HeadPreview ids={marked} />
        <div className="min-w-0">
          <p className="text-sm text-text-muted">{t("episode.location")}</p>
          <p aria-live="polite" className="font-medium">
            {marked.length > 0 ? marked.map(name).join(", ") : t("landing.map.nothing")}
          </p>
        </div>
      </div>
      <AnimatePresence initial={false} mode="wait">
        {focus && (
          <m.p
            key={focus}
            initial={{ y: 4 }}
            animate={{ y: 0 }}
            transition={{ duration: 0.2 }}
            className="mt-3 rounded-xl bg-sunk px-3 py-2 text-sm"
          >
            <span className="font-medium">{name(focus)}.</span> {t(`landing.map.note.${focus}`)}
          </m.p>
        )}
      </AnimatePresence>
    </figure>
  );
}
