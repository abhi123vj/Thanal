"use client";

import { useId } from "react";

/**
 * Thanal's signature drawing: a calm head in profile, facing right, so the
 * side we see is the person's right. Every place on it is one of the app's own
 * pain location keys, so nothing here is a place the app cannot record.
 */
export const PROFILE_WIDTH = 360;
export const PROFILE_HEIGHT = 400;

export type ProfilePlace = {
  id: "top" | "forehead" | "temple_right" | "eye_right" | "side_right" | "back" | "neck" | "face";
  /** Where its hotspot sits. */
  x: number;
  y: number;
  /** The soft shape that fills when it is marked, cut to the head or neck. */
  path: string;
  within?: "neck";
};

export const PROFILE_PLACES: readonly ProfilePlace[] = [
  { id: "top", x: 176, y: 84, path: "M60 40H300V100Q240 88 176 96Q110 104 60 128Z" },
  {
    id: "forehead", x: 262, y: 118,
    path: "M232 92Q262 86 300 96V156Q270 150 244 152Q226 128 232 92Z",
  },
  {
    id: "temple_right", x: 222, y: 150,
    path: "M200 120Q226 110 240 126Q248 148 242 172Q222 184 202 174Q190 150 200 120Z",
  },
  {
    id: "eye_right", x: 266, y: 176,
    path: "M246 176C246 162 256 156 268 157C282 158 294 166 294 178C294 190 282 196 268 196C256 196 246 190 246 176Z",
  },
  {
    id: "side_right", x: 164, y: 164,
    path: "M124 112Q164 100 198 118Q192 150 204 176Q196 214 170 232Q138 228 122 196Q112 150 124 112Z",
  },
  { id: "back", x: 98, y: 196, path: "M40 110Q90 100 124 112Q112 150 122 196Q130 240 150 300H40Z" },
  {
    id: "face", x: 248, y: 244,
    path: "M204 178Q224 188 246 196Q270 202 300 196V320H190Q212 280 204 232Q200 206 204 178Z",
  },
  { id: "neck", x: 186, y: 322, path: "M100 284H260V380H100Z", within: "neck" },
];

/** The outline of head and neck, nape to throat. */
const FACE_LINE =
  "C80 104 130 60 194 60C248 60 280 96 284 142C285 152 288 160 292 168C293 174 291 178 292 184C300 196 309 208 313 216C315 223 308 227 298 227C300 233 302 237 299 241C302 246 301 251 296 254C298 260 294 264 290 266C294 276 292 286 282 292C268 300 248 300 234 296";
const SILHOUETTE = `M130 384C138 344 142 304 140 270C104 252 80 218 80 172${FACE_LINE}C230 322 232 352 240 384`;
/** Only the head, for cutting the places to its shape. */
const HEAD = `M140 270C104 252 80 218 80 172${FACE_LINE}C205 300 170 290 140 270Z`;
const NECK = "M140 262C142 300 138 344 130 384H240C232 352 230 322 234 290Z";
/** Short hair: hairline, crown, nape, over the ear and a short sideburn. */
const HAIR =
  "M254 94C238 66 204 56 170 60C122 66 84 100 82 158C80 200 98 240 134 266C140 246 150 228 162 216C164 190 174 170 192 166C204 164 211 174 211 190C216 160 220 134 230 118C238 106 246 100 254 94Z";
/** An ear, set back from the middle of the head. */
const EAR = "M192 172C178 162 162 170 162 192C162 212 174 228 188 228C198 228 202 218 198 210";
/** The shade the name refers to. The bust is cut by it, like a cameo. */
const DISC = { cx: 186, cy: 200, r: 172 };

export function ProfileHead({
  marked,
  className,
}: {
  marked: ReadonlySet<string>;
  className?: string;
}) {
  const id = useId();
  const ink = {
    fill: "none",
    stroke: "var(--text)",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  } as const;
  // The skin sits a little off the line, like a print made with two plates.
  const offset = "translate(-5 4)";
  return (
    <svg aria-hidden viewBox={`0 0 ${PROFILE_WIDTH} ${PROFILE_HEIGHT}`} className={className}>
      <defs>
        <clipPath id={`${id}head`}>
          <path d={HEAD} transform={offset} />
        </clipPath>
        <clipPath id={`${id}neck`}>
          <path d={NECK} transform={offset} />
        </clipPath>
        <clipPath id={`${id}disc`}>
          <circle {...DISC} />
        </clipPath>
      </defs>
      <circle {...DISC} fill="var(--primary-soft)" />
      <g clipPath={`url(#${id}disc)`}>
        <g transform={offset}>
          <path d={NECK} fill="var(--secondary)" />
          <path d={HEAD} fill="var(--secondary)" />
        </g>
        {PROFILE_PLACES.map((place) => (
          <g key={place.id} clipPath={`url(#${id}${place.within ?? "head"})`}>
            <path
              d={place.path}
              data-place={place.id}
              transform={offset}
              style={{
                fill: "var(--clay-soft)",
                fillOpacity: marked.has(place.id) ? 1 : 0,
                transition: "fill-opacity 300ms ease-out",
              }}
            />
          </g>
        ))}
        <path d={HAIR} fill="var(--hair, var(--brand-leaf))" />
        <g {...ink}>
          <path d={SILHOUETTE} />
          <path d={EAR} />
          <path d="M186 188Q176 194 182 208" strokeWidth="1.5" opacity="0.6" />
          {/* A closed eye, at rest, and a brow. */}
          <path d="M252 176Q264 184 278 176" />
          <path d="M250 158Q264 151 282 156" strokeWidth="1.5" opacity="0.6" />
          {/* A few strands, so the hair has a direction. */}
          <path d="M240 90C206 76 160 82 128 110M214 78C180 72 134 86 108 120" strokeWidth="1.25" opacity="0.35" />
        </g>
      </g>
      <circle {...DISC} fill="none" stroke="var(--brand-leaf)" strokeWidth="1.5" opacity="0.7" />
    </svg>
  );
}
