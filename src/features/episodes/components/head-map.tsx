"use client";

import { cn } from "cn";
import { Check, X } from "lucide-react";
import { useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { locationLabel, PAIN_LOCATIONS } from "../domain/details";
import { ListPicker } from "./detail-pickers";
import { HEAD_AREAS, HEAD_HEIGHT, HEAD_WIDTH, HeadFigure, type HeadSide } from "./head-figure";

const SIDES = ["front", "back"] as const;
const BOTH_SIDES = ["side_left", "side_right"];

const countOn = (side: HeadSide, value: readonly string[]) =>
  HEAD_AREAS.filter((a) => a.side === side && value.includes(a.id)).length;

/**
 * EP-11. Stores the same keys as the list. Every area is a real button with
 * its name, so the map works by keyboard and screen reader, and the list is
 * one tap away.
 */
export function LocationPicker({
  value,
  onChange,
}: {
  value: readonly string[];
  onChange: (ids: string[]) => void;
}) {
  const text = useText();
  const { t } = text;
  const [asList, setAsList] = useState(false);
  // Opens where there is something to see.
  const [side, setSide] = useState<HeadSide>(() =>
    countOn("front", value) === 0 && countOn("back", value) > 0 ? "back" : "front",
  );
  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  const hasBoth = BOTH_SIDES.every((id) => value.includes(id));

  return (
    <div className="space-y-4">
      {asList ? (
        <ListPicker
          label={t("episode.location")}
          options={PAIN_LOCATIONS.map((id) => ({ id, label: locationLabel(text, id) }))}
          value={value}
          onChange={onChange}
        />
      ) : (
        <>
          <p className="text-sm text-text-muted">{t("head.hint")}</p>
          {/* One large picture in a narrow space, both where there is room for them. */}
          <Tabs className="@container" value={side} onValueChange={(next) => setSide(next as HeadSide)}>
            <TabsList aria-label={t("head.side")} className="mb-3 @lg:hidden">
              {SIDES.map((s) => {
                const count = countOn(s, value);
                return (
                  <TabsTrigger key={s} value={s}>
                    {t(`head.${s}`)}
                    {count > 0 && (
                      <>
                        <span aria-hidden> · {count}</span>
                        <span className="sr-only">{t("head.countChosen", { count })}</span>
                      </>
                    )}
                  </TabsTrigger>
                );
              })}
            </TabsList>
            <div className="grid gap-4 @lg:grid-cols-2">
              {SIDES.map((s) => (
                <TabsContent
                  key={s}
                  value={s}
                  forceMount
                  tabIndex={-1}
                  className="data-[state=inactive]:@max-lg:hidden"
                >
                  <View side={s} value={value} onToggle={toggle} />
                </TabsContent>
              ))}
            </div>
          </Tabs>
          <div className="flex flex-wrap gap-2">
            <Chip pressed={value.includes("whole_head")} onClick={() => toggle("whole_head")}>
              {t("labels.location.whole_head")}
            </Chip>
            <Chip
              pressed={hasBoth}
              onClick={() => {
                const others = value.filter((id) => !BOTH_SIDES.includes(id));
                onChange(hasBoth ? others : [...others, ...BOTH_SIDES]);
                // The sides are drawn from behind.
                if (!hasBoth) setSide("back");
              }}
            >
              {t("head.bothSides")}
            </Chip>
          </div>
          <p aria-live="polite" className="sr-only">
            {value.length > 0 &&
              t("head.chosen", { places: value.map((id) => locationLabel(text, id)).join(", ") })}
          </p>
          {value.length > 0 && (
            <ul aria-label={t("head.chosenPlaces")} className="flex flex-wrap gap-2">
              {value.map((id) => (
                <li key={id}>
                  <button
                    type="button"
                    aria-label={t("head.remove", { name: locationLabel(text, id) })}
                    onClick={() => toggle(id)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary-soft px-3 text-left text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                  >
                    {locationLabel(text, id)}
                    <X aria-hidden className="size-4 shrink-0 text-text-muted" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <Button
        type="button"
        variant="ghost"
        className="-ml-4 text-primary-strong"
        onClick={() => setAsList(!asList)}
      >
        {asList ? t("head.asMap") : t("head.asList")}
      </Button>
    </div>
  );
}

function View({
  side,
  value,
  onToggle,
}: {
  side: HeadSide;
  value: readonly string[];
  onToggle: (id: string) => void;
}) {
  const text = useText();
  const { t } = text;
  const whole = value.includes("whole_head");
  const edge = "absolute top-0 text-sm text-text-muted";
  return (
    <div role="group" aria-label={t(side === "front" ? "head.fromFront" : "head.fromBack")}>
      <p aria-hidden className="mb-1 hidden text-center text-sm font-medium @lg:block">
        {t(`head.${side}`)}
      </p>
      <div className="relative mx-auto w-full max-w-72 min-w-60">
        <HeadFigure
          side={side}
          onArea={onToggle}
          paint={(id) =>
            value.includes(id)
              ? { color: "var(--primary-strong)", strength: 0.45 }
              : whole
                ? { color: "var(--primary-strong)", strength: 0.2 }
                : null
          }
          className="block w-full"
        />
        {/* The sides of the picture, from the person's point of view. */}
        <span aria-hidden className={`${edge} left-0`}>
          {t(side === "back" ? "head.left" : "head.right")}
        </span>
        <span aria-hidden className={`${edge} right-0`}>
          {t(side === "back" ? "head.right" : "head.left")}
        </span>
        {HEAD_AREAS.filter((a) => a.side === side).map(({ id, x, y }) => {
          const pressed = value.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={pressed}
              aria-label={locationLabel(text, id)}
              title={locationLabel(text, id)}
              onClick={() => onToggle(id)}
              style={{ left: `${(x / HEAD_WIDTH) * 100}%`, top: `${(y / HEAD_HEIGHT) * 100}%` }}
              className="absolute flex size-11 -translate-1/2 items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
            >
              <span
                aria-hidden
                className={cn(
                  "flex items-center justify-center rounded-full transition-transform duration-150",
                  pressed
                    ? "size-7 border-2 border-primary-strong bg-primary text-on-primary"
                    : "size-3 border-2 border-control bg-surface",
                )}
              >
                {pressed && <Check className="size-4" />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
