import { describe, expect, it } from "vitest";
import { ENDED_UNKNOWN, endedAt, type Episode, newEpisode, startedAt, startedOn } from "./episode";
import {
  endNow, endText, episodeToComplete, firstName, greeting, initials, isLong, soFarText, startText, timeProblem,
} from "./home";
import { getText } from "@/lib/i18n";

const en = getText("en", "24");
const problem = (...args: Parameters<typeof timeProblem>) => {
  const found = timeProblem(...args);
  return found && en.t(`problems.${found}`);
};

const zone = "Asia/Kolkata";
const now = new Date("2026-12-20T16:30:00Z"); // 22:00
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000);
const episode = (change: Partial<Episode> = {}): Episode => ({
  id: "a",
  ...newEpisode(now, zone),
  ...change,
});

it("shows the date only when it is not today", () => {
  expect(startText(en, episode(), now)).toBe("22:00");
  expect(startText(en, episode(startedAt(hoursAgo(24), zone, "approximate")), now)).toBe("19 Dec, about 22:00");
  expect(startText(en, episode(startedOn("2026-12-20", null, zone)), now)).toBe("today");
  expect(startText(en, episode(startedOn("2025-12-20", null, zone)), now)).toBe("20 December 2025");
  expect(endText(en, episode(endedAt(now, zone)), now)).toBe("22:00");
  expect(endText(en, episode(ENDED_UNKNOWN), now)).toBeNull();
});

it("says how long it has lasted, only when the start time is known", () => {
  expect(soFarText(en, episode(startedAt(hoursAgo(2.5), zone)), now)).toBe("2 h 30 min so far");
  expect(soFarText(en, episode(startedAt(hoursAgo(2), zone, "approximate")), now)).toBe("about 2 h so far");
  expect(soFarText(en, episode(startedOn("2026-12-20", null, zone)), now)).toBeNull();
  expect(soFarText(en, episode(), now)).toBeNull();
  expect(soFarText(en, episode(startedAt(hoursAgo(-1), zone)), now)).toBeNull();
});

it("greets by the time of day", () => {
  const times = ["04:59", "05:00", "11:59", "12:00", "16:59", "17:00", "20:59", "21:00", "23:59"];
  expect(times.map((time) => en.t(`home.greeting.${greeting(time)}`))).toEqual([
    "Good night", "Good morning", "Good morning", "Good afternoon", "Good afternoon",
    "Good evening", "Good evening", "Good night", "Good night",
  ]);
});

it("greets by the first name, and draws initials without one", () => {
  expect(firstName("  Asha  Menon ")).toBe("Asha");
  expect(firstName("")).toBeNull();
  expect(firstName(null)).toBeNull();
  expect(initials("Asha Rani Menon", "a@example.com")).toBe("AM");
  expect(initials("asha", null)).toBe("A");
  expect(initials(null, "zed@example.com")).toBe("Z");
  expect(initials("  ", null)).toBe("");
  expect(initials("അനു", null)).toBe("അ");
});

it("asks about an episode only after 72 hours", () => {
  expect(isLong(episode(startedAt(hoursAgo(72), zone)), now)).toBe(false);
  expect(isLong(episode(startedAt(hoursAgo(73), zone)), now)).toBe(true);
});

it("still ends an episode whose start is ahead of this device's clock", () => {
  expect(endNow(episode(), now)).toEqual(endedAt(now, zone));
  expect(endNow(episode(startedAt(hoursAgo(-1), zone)), now)).toEqual(ENDED_UNKNOWN);
  // Open for days: "now" would add days of migraine that never were.
  expect(endNow(episode(startedAt(hoursAgo(73), zone)), now)).toEqual(ENDED_UNKNOWN);
  expect(endNow(episode(startedAt(hoursAgo(71), zone)), now)).toEqual(endedAt(now, zone));
});

it("explains times that cannot be saved", () => {
  expect(problem(episode(startedAt(hoursAgo(-1), zone)), now)).toMatch(/future/);
  expect(problem(episode(startedOn("0202-12-20", "10:00", zone)), now)).toMatch(/year/);
  expect(problem(episode(endedAt(hoursAgo(1), zone)), now)).toMatch(/before the start/);
  expect(problem(episode(startedAt(hoursAgo(1), zone)), now)).toBeNull();
});

describe("add details", () => {
  const ended = endedAt(now, zone);
  const full = episode({ ...ended, id: "full", painPeak: 0, symptomIds: ["nausea"], impact: "normal" });
  it.each([
    ["severity", { painPeak: null }],
    ["symptoms", { symptomIds: [] }],
    ["an end", ENDED_UNKNOWN],
    ["the effect on the day", { impact: null }],
  ])("asks when %s is missing", (_, change) => {
    expect(episodeToComplete([full, { ...full, ...change, id: "b" }], now)?.id).toBe("b");
  });
  it("leaves out complete, dismissed and older episodes", () => {
    const old = { ...full, ...startedAt(hoursAgo(24 * 8), zone), painPeak: null };
    expect(episodeToComplete([full, { ...full, painPeak: null, detailsDismissed: true }, old], now)).toBeNull();
  });
  it("asks whether medication for the attack helped, but not a preventive", () => {
    const dose = { episodeId: "full", category: "acute", effect: null };
    expect(episodeToComplete([full], now, [dose])?.id).toBe("full");
    expect(episodeToComplete([full], now, [{ ...dose, effect: "none" }])).toBeNull();
    expect(episodeToComplete([full], now, [{ ...dose, category: "preventive" }])).toBeNull();
    expect(episodeToComplete([full], now, [{ ...dose, episodeId: null }])).toBeNull();
  });
  it("never asks during an attack", () => {
    expect(episodeToComplete([episode(), { ...full, painPeak: null }], now)).toBeNull();
  });
});
