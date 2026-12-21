import { describe, expect, it } from "vitest";
import { ENDED_UNKNOWN, endedAt, type Episode, newEpisode, startedAt, startedOn } from "./episode";
import { endNow, endText, episodeToComplete, isLong, startText, timeProblem } from "./home";

const zone = "Asia/Kolkata";
const now = new Date("2026-12-20T16:30:00Z"); // 22:00
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000);
const episode = (change: Partial<Episode> = {}): Episode => ({
  id: "a",
  ...newEpisode(now, zone),
  ...change,
});

it("shows the date only when it is not today", () => {
  expect(startText(episode(), now)).toBe("22:00");
  expect(startText(episode(startedAt(hoursAgo(24), zone, "approximate")), now)).toBe("19 Dec, about 22:00");
  expect(startText(episode(startedOn("2026-12-20", null, zone)), now)).toBe("today");
  expect(startText(episode(startedOn("2025-12-20", null, zone)), now)).toBe("20 December 2025");
  expect(endText(episode(endedAt(now, zone)), now)).toBe("22:00");
  expect(endText(episode(ENDED_UNKNOWN), now)).toBeNull();
});

it("asks about an episode only after 72 hours", () => {
  expect(isLong(episode(startedAt(hoursAgo(72), zone)), now)).toBe(false);
  expect(isLong(episode(startedAt(hoursAgo(73), zone)), now)).toBe(true);
});

it("still ends an episode whose start is ahead of this device's clock", () => {
  expect(endNow(episode(), now)).toEqual(endedAt(now, zone));
  expect(endNow(episode(startedAt(hoursAgo(-1), zone)), now)).toEqual(ENDED_UNKNOWN);
});

it("explains times that cannot be saved", () => {
  expect(timeProblem(episode(startedAt(hoursAgo(-1), zone)), now)).toMatch(/future/);
  expect(timeProblem(episode(startedOn("0202-12-20", "10:00", zone)), now)).toMatch(/year/);
  expect(timeProblem(episode(endedAt(hoursAgo(1), zone)), now)).toMatch(/before the start/);
  expect(timeProblem(episode(startedAt(hoursAgo(1), zone)), now)).toBeNull();
});

describe("add details", () => {
  const ended = endedAt(now, zone);
  const full = episode({ ...ended, id: "full", painPeak: 0, symptomIds: ["nausea"] });
  it.each([
    ["severity", { painPeak: null }],
    ["symptoms", { symptomIds: [] }],
    ["an end", ENDED_UNKNOWN],
  ])("asks when %s is missing", (_, change) => {
    expect(episodeToComplete([full, { ...full, ...change, id: "b" }], now)?.id).toBe("b");
  });
  it("leaves out complete, dismissed and older episodes", () => {
    const old = { ...full, ...startedAt(hoursAgo(24 * 8), zone), painPeak: null };
    expect(episodeToComplete([full, { ...full, painPeak: null, detailsDismissed: true }, old], now)).toBeNull();
  });
  it("never asks during an attack", () => {
    expect(episodeToComplete([episode(), { ...full, painPeak: null }], now)).toBeNull();
  });
});
