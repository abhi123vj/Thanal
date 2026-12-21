import { expect, it } from "vitest";
import { PAIN_LOCATIONS } from "../domain/details";
import { HEAD_AREAS, HEAD_WIDTH } from "./head-figure";

it("draws every location once, except the whole head", () => {
  expect(HEAD_AREAS.map((a) => a.id).sort()).toEqual(
    PAIN_LOCATIONS.map((l) => l.id).filter((id) => id !== "whole_head").sort(),
  );
});

it("keeps 44 px buttons apart when the picture is 240 px wide", () => {
  for (const a of HEAD_AREAS) {
    for (const b of HEAD_AREAS) {
      if (a.id === b.id || a.side !== b.side) continue;
      const apart = Math.hypot(a.x - b.x, a.y - b.y) * (240 / HEAD_WIDTH);
      expect(apart, `${a.id} and ${b.id}`).toBeGreaterThanOrEqual(44);
    }
  }
});

it("puts the person's left on our right from the front, and on our left from behind", () => {
  const x = (id: string) => HEAD_AREAS.find((a) => a.id === id)!.x;
  expect(x("temple_left")).toBeGreaterThan(x("temple_right"));
  expect(x("eye_left")).toBeGreaterThan(x("eye_right"));
  expect(x("side_left")).toBeLessThan(x("side_right"));
});
