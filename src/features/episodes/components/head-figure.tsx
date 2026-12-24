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
  { id: "top", side: "front", x: 100, y: 30, path: "M20 0H180V58Q140 45 100 47Q60 45 20 58Z" },
  {
    id: "forehead", side: "front", x: 100, y: 68,
    path: "M66 62Q100 50 134 62Q142 65 141 74Q140 84 130 83Q100 76 70 83Q60 84 59 74Q58 65 66 62Z",
  },
  { id: "temple_right", side: "front", x: 46, y: 85, path: "M26 68Q54 54 54 72Q52 86 56 98Q60 116 50 121Q38 126 26 118Z" },
  { id: "temple_left", side: "front", x: 154, y: 85, path: "M174 68Q146 54 146 72Q148 86 144 98Q140 116 150 121Q162 126 174 118Z" },
  {
    id: "eye_right", side: "front", x: 78, y: 104,
    path: "M60 104C60 92 68 87 78 87C89 87 97 93 97 104C97 115 89 121 78 121C68 121 60 116 60 104Z",
  },
  {
    id: "eye_left", side: "front", x: 122, y: 104,
    path: "M140 104C140 92 132 87 122 87C111 87 103 93 103 104C103 115 111 121 122 121C132 121 140 116 140 104Z",
  },
  {
    id: "face", side: "front", x: 100, y: 158,
    path: "M20 128Q42 132 58 123Q80 131 93 119Q100 108 107 119Q120 131 142 123Q158 132 180 128V210H20Z",
  },
  { id: "side_left", side: "back", x: 48, y: 95, path: "M20 0H76C64 50 62 130 74 210H20Z" },
  { id: "side_right", side: "back", x: 152, y: 95, path: "M180 0H124C136 50 138 130 126 210H180Z" },
  { id: "back", side: "back", x: 100, y: 95, path: "M76 0H124C136 50 138 130 126 210H74C62 130 64 50 76 0Z" },
  { id: "neck", side: "back", x: 100, y: 207, path: "M20 160H180V240H20Z", within: "neck" },
];

const FACE =
  "M100 16C62 16 40 44 40 88C40 112 42 126 48 143C57 169 79 193 100 193C121 193 143 169 152 143C158 126 160 112 160 88C160 44 138 16 100 16Z";
/** Short hair, parted at one side. */
const HAIR_FRONT =
  "M41 104C35 92 32 78 34 62C38 26 66 6 102 6C138 6 164 28 166 64C167 80 164 93 159 104C157 88 153 74 143 62C124 62 98 56 84 40C78 54 62 62 54 68C46 78 43 90 41 104Z";
const HAIR_BACK =
  "M100 6C60 6 34 34 34 76C34 104 38 126 48 146C54 160 64 170 76 176C84 180 92 176 100 180C108 176 116 180 124 176C136 170 146 160 152 146C162 126 166 104 166 76C166 34 140 6 100 6Z";
const NECK =
  "M76 160L76 198C76 208 66 212 48 216C32 220 22 225 18 234H182C178 225 168 220 152 216C134 212 124 208 124 198L124 160Z";
const TOP = "M14 236C20 222 34 217 54 212C66 226 84 232 100 232C116 232 134 226 146 212C166 217 180 222 186 236Z";
const EAR = "M42 98C32 91 26 101 29 115C31 128 38 134 46 131Z";

/** What an area looks like: 0 is untouched, 1 is the strongest. */
export type Paint = { color: string; strength: number };
const SKIN = "var(--primary-soft)";
const HAIR = "var(--primary)";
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
  selected,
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
  /** One area with a dark edge, for the maps that look back. */
  selected?: string | null;
  /** Off for small pictures, where a face would only be noise. */
  features?: boolean;
  className?: string;
}) {
  const id = useId();
  const areas = HEAD_AREAS.filter((a) => a.side === side);
  // The head overlaps the neck, so the neck is drawn first.
  const ordered = areas.toSorted((a, b) => Number(b.within === "neck") - Number(a.within === "neck"));
  const line = {
    fill: "none", stroke: "var(--control)", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round",
  } as const;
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
            // Only a marked area has an edge, so that the face is not cut up.
            stroke: a.id === selected ? "var(--text)" : strength > 0 ? "var(--surface)" : "none",
            strokeWidth: a.id === selected ? 5 : 2,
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
          {side === "front" && <path d={FACE} />}
          <path d={side === "front" ? HAIR_FRONT : HAIR_BACK} />
        </clipPath>
        <clipPath id={`${id}neck`}>
          <path d={NECK} />
        </clipPath>
      </defs>
      <path d={NECK} fill={SKIN} />
      {ordered.filter((a) => a.within === "neck").map(area)}
      <path d={NECK} {...line} pointerEvents="none" />
      <path d={TOP} {...line} fill="var(--secondary)" pointerEvents="none" />
      {[undefined, `matrix(-1 0 0 1 ${HEAD_WIDTH} 0)`].map((transform) => (
        <path key={transform ?? "right"} d={EAR} transform={transform} {...line} fill={SKIN} />
      ))}
      {side === "front" && <path d={FACE} {...line} fill={SKIN} />}
      <path d={side === "front" ? HAIR_FRONT : HAIR_BACK} fill={HAIR} />
      {ordered.filter((a) => a.within !== "neck").map(area)}
      <path d={side === "front" ? HAIR_FRONT : HAIR_BACK} {...line} pointerEvents="none" />
      {features && (
        <g {...line} stroke="var(--text-muted)" pointerEvents="none">
          {side === "front" ? (
            <>
              {/* Closed eyes, at rest. */}
              <path d="M66 111Q77 119 88 111M112 111Q123 119 134 111" strokeWidth="2.25" />
              <path d="M64 93Q76 86 88 91M112 91Q124 86 136 93" strokeWidth="2" opacity="0.7" />
              <path d="M101 116Q97 132 97 136Q100 140 105 137" opacity="0.7" />
              <path d="M87 171Q100 179 113 171" strokeWidth="2.25" />
              <path d="M98 14C90 22 86 30 84 40M116 13C134 18 148 32 152 50" opacity="0.4" />
            </>
          ) : (
            <path
              d="M100 34C86 36 74 48 68 70M100 34C116 34 128 48 134 72M100 34C98 60 88 84 84 116M100 34C106 62 114 84 118 118M66 146Q74 158 84 162M134 146Q126 158 116 162"
              opacity="0.4"
            />
          )}
        </g>
      )}
      {counts &&
        areas.map((a) => {
          const count = counts.get(a.id);
          return count ? (
            <g key={a.id} pointerEvents="none">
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
