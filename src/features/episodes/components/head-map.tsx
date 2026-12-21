"use client";

import { cn } from "cn";
import { Check } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { locationLabel, PAIN_LOCATIONS } from "../domain/details";
import { ListPicker } from "./detail-pickers";

/**
 * Where each place is drawn, in percent of its view. The person faces us in
 * the front view, so their left is on our right; from behind, it is not.
 */
const FRONT = [
  { id: "top", x: 50, y: 9 },
  { id: "forehead", x: 50, y: 27 },
  { id: "temple_right", x: 17, y: 38 },
  { id: "temple_left", x: 83, y: 38 },
  { id: "eye_right", x: 35, y: 48 },
  { id: "eye_left", x: 65, y: 48 },
  { id: "face", x: 50, y: 74 },
] as const;
const BACK = [
  { id: "side_left", x: 17, y: 38 },
  { id: "side_right", x: 83, y: 38 },
  { id: "back", x: 50, y: 40 },
  { id: "neck", x: 50, y: 88 },
] as const;

/**
 * EP-11 (v1.3). Stores the same keys as the list. Every place is a real
 * button with its name, so the map works by keyboard and screen reader, and
 * the list is one tap away.
 */
export function LocationPicker({
  value,
  onChange,
}: {
  value: readonly string[];
  onChange: (ids: string[]) => void;
}) {
  const [asList, setAsList] = useState(false);
  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);

  return (
    <div className="space-y-3">
      {asList ? (
        <ListPicker
          label="Pain location"
          options={PAIN_LOCATIONS}
          value={value}
          onChange={onChange}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <View title="Front" spots={FRONT} value={value} onToggle={toggle} />
            <View title="Back" spots={BACK} value={value} onToggle={toggle} back />
          </div>
          <Chip pressed={value.includes("whole_head")} onClick={() => toggle("whole_head")}>
            Whole head
          </Chip>
          <p aria-live="polite" className="text-sm text-text-muted">
            {value.length > 0
              ? `Chosen: ${value.map(locationLabel).join(", ")}`
              : "Tap where it hurts. Left and right are yours."}
          </p>
        </>
      )}
      <Button
        type="button"
        variant="ghost"
        className="-ml-4 text-primary"
        onClick={() => setAsList(!asList)}
      >
        {asList ? "Show on a map" : "Show as a list"}
      </Button>
    </div>
  );
}

function View({
  title,
  spots,
  value,
  onToggle,
  back = false,
}: {
  title: string;
  spots: readonly { id: string; x: number; y: number }[];
  value: readonly string[];
  onToggle: (id: string) => void;
  back?: boolean;
}) {
  return (
    <div role="group" aria-label={`Head from the ${title.toLowerCase()}`}>
      <p className="mb-1 text-center text-sm font-medium">{title}</p>
      <div className="relative mx-auto aspect-[5/6] w-full max-w-56">
        <svg
          aria-hidden
          viewBox="0 0 100 120"
          className="absolute inset-0 size-full text-control"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <ellipse cx="50" cy="48" rx="36" ry="44" />
          <path d="M38 92 L36 112 M62 92 L64 112" />
          {back ? (
            <path d="M24 30 Q50 18 76 30" strokeDasharray="3 3" />
          ) : (
            <>
              <path d="M8 46 Q4 54 9 60 M92 46 Q96 54 91 60" />
              <path d="M50 54 L47 66 L52 67" />
            </>
          )}
        </svg>
        {/* The sides of the picture, from the person's point of view. */}
        <span aria-hidden className="absolute bottom-0 left-0 text-xs text-text-muted">
          {back ? "Left" : "Right"}
        </span>
        <span aria-hidden className="absolute right-0 bottom-0 text-xs text-text-muted">
          {back ? "Right" : "Left"}
        </span>
        {spots.map(({ id, x, y }) => {
          const pressed = value.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={pressed}
              aria-label={locationLabel(id)}
              title={locationLabel(id)}
              onClick={() => onToggle(id)}
              style={{ left: `${x}%`, top: `${(y / 120) * 100}%` }}
              className={cn(
                "absolute flex size-11 -translate-1/2 items-center justify-center rounded-full border-2 outline-none",
                "focus-visible:ring-[3px] focus-visible:ring-ring/50",
                pressed
                  ? "border-primary bg-primary text-on-primary"
                  : "border-control bg-surface/80 text-text",
              )}
            >
              {pressed ? <Check aria-hidden className="size-5" /> : <span aria-hidden className="size-2 rounded-full bg-current" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
