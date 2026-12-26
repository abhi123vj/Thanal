import { expect, it } from "vitest";
import { locationLabel, PAIN_LOCATIONS } from "./details";
import { episodeFieldsSchema, newEpisode } from "./episode";
import { getText } from "@/lib/i18n";

const en = getText("en");

const base = newEpisode(new Date("2026-12-20T16:30:00Z"), "Asia/Kolkata");

it("reads a v1.0 record, which lacks the details, as not recorded", () => {
  const older: Record<string, unknown> = { ...base };
  for (const field of ["painLocationIds", "painQualityIds", "triggerIds", "aura", "reliefMethods", "warning"]) {
    delete older[field];
  }
  expect(episodeFieldsSchema.parse(older)).toMatchObject({
    painLocationIds: [],
    painQualityIds: [],
    triggerIds: [],
    aura: null,
    warning: null,
    reliefMethods: [],
  });
});

it("gives quick logging no extra answers to make", () => {
  expect(base).toMatchObject({ painLocationIds: [], aura: null, reliefMethods: [] });
});

it("keeps aura types only when there was an aura", () => {
  const aura = (present: "yes" | "no" | "unsure", typeIds: string[]) =>
    episodeFieldsSchema.safeParse({ ...base, aura: { present, typeIds } }).success;
  expect(aura("yes", ["visual"])).toBe(true);
  expect(aura("yes", [])).toBe(true);
  expect(aura("no", [])).toBe(true);
  expect(aura("no", ["visual"])).toBe(false);
  expect(aura("unsure", ["visual"])).toBe(false);
});

it("records whether each relief method helped, or not recorded", () => {
  const relief = (helped: unknown) =>
    episodeFieldsSchema.safeParse({ ...base, reliefMethods: [{ id: "rest", helped }] }).success;
  expect(relief("yes")).toBe(true);
  expect(relief(null)).toBe(true);
  expect(relief("maybe")).toBe(false);
});

it("has unique location keys, and shows a newer one without failing", () => {
  const ids = [...PAIN_LOCATIONS];
  expect(new Set(ids).size).toBe(ids.length);
  expect(locationLabel(en, "forehead")).toBe("Forehead");
  expect(locationLabel(en, "from_a_later_version")).toBe("Another place");
});

it("keeps signs and their time only when there were any", () => {
  const warning = (present: "yes" | "no" | "unsure", signIds: string[], lead: string | null) =>
    episodeFieldsSchema.safeParse({ ...base, warning: { present, signIds, lead } }).success;
  expect(warning("yes", ["yawning"], "under_1h")).toBe(true);
  expect(warning("yes", [], null)).toBe(true);
  expect(warning("no", [], null)).toBe(true);
  expect(warning("no", ["yawning"], null)).toBe(false);
  expect(warning("unsure", [], "under_1h")).toBe(false);
  expect(warning("yes", [], "soon")).toBe(false);
});
