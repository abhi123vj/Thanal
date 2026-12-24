import { expect, it } from "vitest";
import { checkInTable } from "../../reports/domain/tables";
import { type CheckIn, checkInFieldsSchema, isAnswered, reportsClearDay } from "./check-in";
import { describeCheckIn } from "./describe";
import { getText } from "@/lib/i18n";

const en = getText("en");

const day = { date: "2026-12-21", timeZone: "Asia/Kolkata" };

it("reads a missing answer as not recorded, so devices can merge theirs", () => {
  const parsed = checkInFieldsSchema.parse({ ...day, stress: 2 });
  expect(parsed).toMatchObject({ hadHeadache: null, wellbeing: null, stress: 2, customFactors: {} });
  expect(isAnswered(parsed)).toBe(true);
  expect(isAnswered(checkInFieldsSchema.parse(day))).toBe(false);
});

it("refuses scores outside 1 to 5, and too many own questions", () => {
  expect(checkInFieldsSchema.safeParse({ ...day, wellbeing: 0 }).success).toBe(false);
  expect(checkInFieldsSchema.safeParse({ ...day, sleepQuality: 6 }).success).toBe(false);
  const many = Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`f${i}`, 3]));
  expect(checkInFieldsSchema.safeParse({ ...day, customFactors: many }).success).toBe(false);
});

it("treats only an explicit no as a day without headache", () => {
  expect(reportsClearDay({ hadHeadache: false, hadMigraine: null })).toBe(true);
  expect(reportsClearDay({ hadHeadache: false, hadMigraine: true })).toBe(false);
  expect(reportsClearDay({ hadHeadache: null, hadMigraine: null })).toBe(false);
});

const checkIn: CheckIn = {
  ...checkInFieldsSchema.parse({
    ...day,
    hadHeadache: false,
    sleepQuality: 2,
    customFactors: { f1: 5 },
  }),
  id: day.date,
};
const custom = [{ id: "f1", kind: "check_in_factor" as const, label: "Screen time", archived: true }];

it("describes only what was answered", () => {
  expect(describeCheckIn(en, checkIn, custom)).toEqual([
    "Headache: no",
    "Sleep: Badly",
    "Screen time: 5, high",
  ]);
});

it("exports one row a day, with blanks for questions not answered", () => {
  const [header, row] = checkInTable(en, [checkIn], custom);
  expect(header).toEqual([
    "Date", "Headache", "Migraine", "Wellbeing (1-5)", "Sleep quality (1-5)", "Stress (1-5)",
    "Drinking (1-5)", "Screen time (1-5)",
  ]);
  expect(row).toEqual(["2026-12-21", "No", null, null, 2, null, null, 5]);
});
