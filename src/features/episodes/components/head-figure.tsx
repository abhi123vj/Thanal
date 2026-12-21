"use client";

import { useId } from "react";

export type HeadSide = "front" | "back";
export type HeadArea = {
  id: string;
  side: HeadSide;
  /** Its outline, cut to the shape of the head or neck. */
  path: string;
  /** Its middle, where its button and its count go. */
  x: number;
  y: number;
  within?: "neck";
};

export const HEAD_WIDTH = 200;
export const HEAD_HEIGHT = 232;

/**
 * One area for each pain location, except "whole_head", which is all of them.
 * The person faces us from the front, so their left is on our right; from
 * behind, it is not. Middles are at least 37 units apart, so 44 px buttons
 * do not overlap when the picture is 240 px wide.
 */
export const HEAD_AREAS: readonly HeadArea[] = [
  { id: "top", side: "front", x: 100, y: 30, path: "M20 0H180V60C150 40 50 40 20 60Z" },
  {
    id: "forehead", side: "front", x: 100, y: 68,
    path: "M62 48C85 44 115 44 138 48L140 87C116 80 84 80 60 87Z",
  },
  { id: "temple_right", side: "front", x: 46, y: 85, path: "M20 60C34 52 48 49 62 48L60 87L57 120H20Z" },
  { id: "temple_left", side: "front", x: 154, y: 85, path: "M180 60C166 52 152 49 138 48L140 87L143 120H180Z" },
  {
    id: "eye_right", side: "front", x: 78, y: 104,
    path: "M60 87C74 82 88 81 100 81V112C92 126 68 128 57 120Z",
  },
  {
    id: "eye_left", side: "front", x: 122, y: 104,
    path: "M140 87C126 82 112 81 100 81V112C108 126 132 128 143 120Z",
  },
  {
    id: "face", side: "front", x: 100, y: 158,
    path: "M20 120H57C68 128 92 126 100 112C108 126 132 128 143 120H180V210H20Z",
  },
  { id: "side_left", side: "back", x: 48, y: 95, path: "M20 0H76C64 50 62 130 74 210H20Z" },
  { id: "side_right", side: "back", x: 152, y: 95, path: "M180 0H124C136 50 138 130 126 210H180Z" },
  { id: "back", side: "back", x: 100, y: 95, path: "M76 0H124C136 50 138 130 126 210H74C62 130 64 50 76 0Z" },
  { id: "neck", side: "back", x: 100, y: 207, path: "M60 170H140V240H60Z", within: "neck" },
];

const HEAD =
  "M100 12C58 12 34 44 34 90C34 110 36 124 41 140C49 168 74 196 100 196C126 196 151 168 159 140C164 124 166 110 166 90C166 44 142 12 100 12Z";
const NECK = "M75 180L74 212C74 220 70 226 62 230H138C130 226 126 220 126 212L125 180Z";
const EAR = "M35 96C24 90 19 102 23 117C26 130 34 135 41 132Z";

/** What an area looks like: 0 is untouched, 1 is the strongest. */
export type Paint = { color: string; strength: number };
const UNTOUCHED: Paint = { color: "var(--primary-strong)", strength: 0 };

/**
 * A calm, neutral head. Decoration for screen readers: whoever shows it also
 * gives the names in words, as buttons or as a list.
 */
export function HeadFigure({
  side,
  paint,
  counts,
  onArea,
  features = true,
  className,
}: {
  side: HeadSide;
  /** Left out, every area is untouched. */
  paint?: (id: string) => Paint | null;
  /** Written on the areas, so that shades are never the only sign. */
  counts?: ReadonlyMap<string, number>;
  /** Tapping anywhere in an area works, not only on its button. */
  onArea?: (id: string) => void;
  /** Off for small pictures, where a face would only be noise. */
  features?: boolean;
  className?: string;
}) {
  const id = useId();
  const areas = HEAD_AREAS.filter((a) => a.side === side);
  // The head overlaps the neck, so the neck is drawn first.
  const ordered = areas.toSorted((a, b) => Number(b.within === "neck") - Number(a.within === "neck"));
  const line = { fill: "none", stroke: "var(--text-muted)", strokeWidth: 2, strokeLinecap: "round" } as const;
  const area = (a: HeadArea) => {
    const { color, strength } = paint?.(a.id) ?? UNTOUCHED;
    return (
      <g key={a.id} clipPath={`url(#${id}${a.within ?? "head"})`}>
        <path
          d={a.path}
          data-area={a.id}
          data-strength={strength}
          onClick={onArea && (() => onArea(a.id))}
          className={onArea && "cursor-pointer"}
          style={{
            fill: color,
            fillOpacity: strength,
            stroke: "var(--surface)",
            strokeWidth: 2.5,
            transition: "fill-opacity 150ms ease-out",
          }}
        />
      </g>
    );
  };
  return (
    <svg aria-hidden viewBox={`0 0 ${HEAD_WIDTH} ${HEAD_HEIGHT}`} className={className}>
      <defs>
        <clipPath id={`${id}head`}>
          <path d={HEAD} />
        </clipPath>
        <clipPath id={`${id}neck`}>
          <path d={NECK} />
        </clipPath>
      </defs>
      <path d={NECK} fill="var(--primary-soft)" />
      {ordered.filter((a) => a.within === "neck").map(area)}
      <path d={NECK} {...line} stroke="var(--control)" />
      {[undefined, `matrix(-1 0 0 1 ${HEAD_WIDTH} 0)`].map((transform) => (
        <path key={transform ?? "right"} d={EAR} transform={transform} fill="var(--primary-soft)" stroke="var(--control)" strokeWidth="2" />
      ))}
      {/* Hides the neck behind the chin. */}
      <path d={HEAD} fill="var(--surface)" />
      <path d={HEAD} fill="var(--primary-soft)" />
      {ordered.filter((a) => a.within !== "neck").map(area)}
      <path d={HEAD} {...line} stroke="var(--control)" pointerEvents="none" />
      {features && (
        <g {...line} pointerEvents="none" opacity="0.75">
          {side === "front" ? (
            <>
              {/* Closed eyes, at rest. */}
              <path d="M66 112Q78 120 90 112M110 112Q122 120 134 112" />
              <path d="M66 92Q77 87 89 91M111 91Q123 87 134 92" strokeWidth="1.5" />
              <path d="M100 118Q95 134 97 138Q100 141 105 138" strokeWidth="1.5" />
              <path d="M86 176Q100 184 114 176" />
            </>
          ) : (
            <path
              d="M100 30Q82 36 76 58M100 30Q118 36 124 58M100 30Q99 44 100 62M82 168L85 182M94 172L95 187M106 172L105 187M118 168L115 182"
              strokeWidth="1.5"
            />
          )}
        </g>
      )}
      {counts &&
        areas.map((a) => {
          const count = counts.get(a.id);
          return count ? (
            <g key={a.id}>
              <circle cx={a.x} cy={a.y} r="13" fill="var(--surface)" stroke="var(--control)" />
              <text
                x={a.x}
                y={a.y}
                dy="0.35em"
                textAnchor="middle"
                fontSize="14"
                fontWeight="600"
                fill="var(--text)"
              >
                {count}
              </text>
            </g>
          ) : null;
        })}
    </svg>
  );
}

/** Both sides, small. Shows at a glance where it hurt; the words are beside it. */
export function HeadPreview({ ids }: { ids: readonly string[] }) {
  const whole = ids.includes("whole_head");
  const paint = (id: string) =>
    whole || ids.includes(id) ? { color: "var(--primary-strong)", strength: 0.75 } : null;
  return (
    <span aria-hidden className="flex shrink-0 gap-1">
      <HeadFigure side="front" paint={paint} features={false} className="w-10" />
      <HeadFigure side="back" paint={paint} features={false} className="w-10" />
    </span>
  );
}
