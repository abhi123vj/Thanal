import { expect, type Page } from "@playwright/test";
import { deviceTimeZone, addDays, addMonths, localDateOf, monthOf, startOfMonth, toInstant } from "../../src/lib/dates";
import { getText } from "../../src/lib/i18n";

const en = getText("en");
import { expectNoSidewaysScroll, seed, startAsNewUser, test, type User } from "./helpers";

// Playwright's browser uses this machine's zone.
const zone = deviceTimeZone();
const today = localDateOf(new Date(), zone);
const lastMonth = addMonths(monthOf(today), -1);
const inLastMonth = (day: number) => `${lastMonth}-${String(day).padStart(2, "0")}`;
/** "5 November", as spoken in the calendar. */
const spoken = (date: string) => en.date(date).replace(/ \d+$/, "");

type Row = Parameters<typeof seed>[2][number];
const episode = (date: string, more: Row = {}): Row => ({
  type: "migraine",
  status: "ended",
  startAt: toInstant(date, "09:00", zone),
  startPrecision: "exact",
  startDate: date,
  endAt: toInstant(date, "12:00", zone),
  endPrecision: "exact",
  endDate: date,
  timeZone: zone,
  painPeak: null,
  symptomIds: [],
  impact: null,
  notes: null,
  detailsDismissed: false,
  ...more,
});
const dose = (date: string, medicationName: string, more: Row = {}): Row => ({
  medicationId: "m1",
  medicationName,
  category: "acute",
  dose: "1 tablet",
  takenAt: toInstant(date, "10:00", zone),
  takenPrecision: "exact",
  takenDate: date,
  timeZone: zone,
  episodeId: null,
  effect: null,
  notes: null,
  ...more,
});

async function openHistory(page: Page) {
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "History" }).click();
  await expect(page.getByRole("heading", { name: "History" })).toBeVisible();
}
const rows = (page: Page) => page.getByRole("list", { name: "Episodes" }).getByRole("listitem");

async function seedAFew(user: User) {
  await seed(user, "customOptions", [{ id: "c1", kind: "symptom", label: "Ringing ears", archived: false }]);
  await seed(user, "episodes", [
    // Two on one day, one of them carried over from the month before.
    episode(inLastMonth(2), { id: "e1", painPeak: 8, notes: "After a Long drive" }),
    episode(addDays(startOfMonth(lastMonth), -2), {
      type: "unsure",
      endAt: toInstant(inLastMonth(2), "08:00", zone),
      endDate: inLastMonth(2),
      painPeak: 4,
    }),
    episode(inLastMonth(10), { type: "headache", painPeak: 0, symptomIds: ["nausea", "c1"] }),
    episode(inLastMonth(15), { notes: "വെളിച്ചം സഹിക്കാൻ വയ്യ" }),
    episode(inLastMonth(18), { status: "ongoing", endAt: null, endDate: null, endPrecision: null, painPeak: 5 }),
  ]);
  await seed(user, "medicationLogs", [
    dose(inLastMonth(2), "Test tablet", { episodeId: "e1" }),
    dose(inLastMonth(12), "Other pill"),
  ]);
}

test("the calendar: months, marks that differ in shape, days and keys", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seedAFew(user);
  await openHistory(page);
  const month = page.getByRole("grid");
  await expect(page.getByRole("heading", { name: en.month(monthOf(today)), exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Next month" })).toBeDisabled();
  await expect(month.getByRole("columnheader").first()).toHaveAccessibleName("Monday");
  const tomorrow = addDays(today, 1);
  if (monthOf(tomorrow) === monthOf(today)) {
    await expect(month.getByRole("button", { name: `${spoken(tomorrow)}, nothing recorded`, exact: true })).toBeDisabled();
  }

  await page.getByRole("button", { name: "Previous month" }).click();
  await expect(page.getByRole("heading", { name: en.month(lastMonth), exact: true })).toBeVisible();
  await expect(page.getByText("marked on its start day only")).toBeVisible();
  await expectNoSidewaysScroll(page);

  const both = month.getByRole("button", {
    name: `${spoken(inLastMonth(2))}, migraine and other headache, 2 episodes, highest severity 8, 1 dose`,
    exact: true,
  });
  await expect(both).toHaveText("22");
  const carried = month.getByRole("button", { name: `${spoken(inLastMonth(1))}, other headache, 1 episode, highest severity 4`, exact: true });
  const box = (await carried.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);

  // Three bars for severe, two for moderate, none when it was not recorded.
  await expect(both.locator("[data-level]")).toHaveAttribute("data-level", "3");
  await expect(carried.locator("[data-level]")).toHaveAttribute("data-level", "2");
  await expect(
    month.getByRole("button", { name: `${spoken(inLastMonth(15))}, migraine, 1 episode`, exact: true }).locator("[data-level]"),
  ).toHaveAttribute("data-level", "0");
  await expect(page.getByText("shows its worst pain on each of them")).toBeVisible();

  // Filled against hollow, whatever the colours are.
  const fill = (day: typeof both) => day.locator("circle").evaluate((c) => getComputedStyle(c).fill);
  expect(await fill(both)).not.toBe("none");
  expect(await fill(carried)).toBe("none");
  // The open episode is marked on its start day only.
  await expect(month.getByRole("button", { name: `${spoken(inLastMonth(19))}, nothing recorded`, exact: true })).toBeVisible();

  await both.click();
  await expect(both).toHaveAttribute("aria-pressed", "true");
  await expect(rows(page)).toHaveCount(2);
  await expect(page.getByText("Test tablet")).toBeVisible();

  // Keys: back over the start of the month, then select.
  await both.press("ArrowLeft");
  await carried.press("ArrowLeft");
  const before = addDays(inLastMonth(1), -1);
  await expect(page.getByRole("heading", { name: en.month(monthOf(before)), exact: true })).toBeVisible();
  const day = month.getByRole("button", { name: spoken(before) });
  await expect(day).toBeFocused();
  await day.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: en.date(addDays(before, -7)) })).toBeVisible();
  await expect(page.getByText("Nothing recorded", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Add episode on this day" }).click();
  await expect(page).toHaveURL(/\/episodes\/new$/);
  await page.goBack();
  await expect(page.getByRole("heading", { name: en.date(addDays(before, -7)) })).toBeVisible();
  await expect(page).toHaveURL(/\/history$/);
});

test("the list: filters combine, search, and one Clear", async ({ page }) => {
  const user = await startAsNewUser(page);
  await openHistory(page);
  await page.getByRole("tab", { name: "List" }).click();
  await expect(page.getByText("No episodes recorded.")).toBeVisible();
  await seedAFew(user);
  await expect(rows(page)).toHaveCount(5);

  await page.getByRole("button", { name: "Filters" }).click();
  await expectNoSidewaysScroll(page);
  await page.getByLabel("Severity").selectOption({ label: "Severity not recorded" });
  await expect(rows(page)).toHaveCount(1);
  await page.getByLabel("Severity").selectOption({ label: "No pain (0)" });
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText("No pain");
  await page.getByLabel("Type").selectOption({ label: "Migraine" });
  await expect(page.getByText("Nothing matches these filters.")).toBeVisible();
  await expect(page.getByRole("list", { name: "Filters in use" }).getByRole("listitem")).toHaveText([
    "Migraine",
    "No pain (0)",
  ]);
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(rows(page)).toHaveCount(5);
  await expect(page.getByLabel("Severity")).toHaveValue("");

  // The one carried over from the month before is in this range too.
  await page.getByLabel("From").fill(inLastMonth(1));
  await page.getByLabel("To", { exact: true }).fill(inLastMonth(10));
  await expect(rows(page)).toHaveCount(3);
  await page.getByLabel("Search").fill("TABLET drive");
  await expect(rows(page)).toHaveCount(1);
  await rows(page).getByRole("link").click();
  await expect(page).toHaveURL(/\/episodes\/e1$/);
  await page.goBack();
  await expect(page.getByLabel("Search")).toHaveValue("TABLET drive");
  await expect(rows(page)).toHaveCount(1);

  await page.getByRole("button", { name: "Clear filters" }).click();
  for (const text of ["ringing", "വെളിച്ചം"]) {
    await page.getByLabel("Search").fill(text);
    await expect(rows(page)).toHaveCount(1);
  }
  expect(page.url()).toMatch(/\/history$/);
});

test("medication: by month, and by the logged name", async ({ page, context }) => {
  const user = await startAsNewUser(page);
  await seed(
    user,
    "medicationLogs",
    Array.from({ length: 40 }, (_, i) => dose(addDays(today, -i), i % 2 ? "Test tablet" : "Other pill")),
  );
  await openHistory(page);
  await page.getByRole("tab", { name: "Medication" }).click();
  await expect(page.getByText("40 doses")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 }).first()).toHaveText(en.month(monthOf(today)));
  await expect(page.getByText("Showing 30 of 40")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await page.getByRole("button", { name: "Show more" }).click();
  await expect(page.getByRole("button", { name: "Show more" })).toBeHidden();
  await expect(page.getByRole("tabpanel").getByRole("listitem").nth(30).getByRole("button").first()).toBeFocused();
  await page.getByLabel("Medication", { exact: true }).and(page.locator("select")).selectOption("Test tablet");
  await expect(page.getByText("20 doses")).toBeVisible();

  // Without a connection, what is on this device is not called a full history.
  await context.setOffline(true);
  await expect(page.getByText("Older records may be missing until you are online.")).toBeVisible();
});

test("500 episodes stay quick @timing", async ({ page }, info) => {
  const user = await startAsNewUser(page);
  const all = Array.from({ length: 500 }, (_, i) =>
    episode(addDays(today, -1 - i), {
      type: i % 5 === 0 ? "headache" : "migraine",
      painPeak: i % 11,
      notes: `Note ${i} ${"some words ".repeat(20)}`,
      symptomIds: ["nausea", "head_pain"],
    }),
  );
  await seed(user, "episodes", all.slice(0, 250));
  await seed(user, "episodes", all.slice(250));
  await openHistory(page);
  await expect(page.getByText("Older records may still be loading.")).toBeHidden();

  // Measured in the page, from the action to the first frame that shows it.
  const measure = (action: "tab" | "search", expected: string) =>
    page.evaluate(
      ([what, text]) =>
        new Promise<number>((resolve) => {
          const start = performance.now();
          const check = () => {
            const shown = [...document.querySelectorAll('[role="status"]')].some((s) => s.textContent === text);
            if (shown) resolve(Math.round(performance.now() - start));
            else requestAnimationFrame(check);
          };
          if (what === "tab") {
            const tab = [...document.querySelectorAll<HTMLElement>('[role="tab"]')].find((t) => t.textContent === "List");
            tab!.focus();
          } else {
            const input = document.querySelector<HTMLInputElement>('input[type="search"]')!;
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "note 499");
            input.dispatchEvent(new Event("input", { bubbles: true }));
          }
          requestAnimationFrame(check);
        }),
      [action, expected] as const,
    );
  const list = await measure("tab", "500 episodes");
  await expect(rows(page)).toHaveCount(30);
  await page.getByRole("button", { name: "Show more" }).click();
  await expect(rows(page)).toHaveCount(60);
  await expect(rows(page).nth(30).getByRole("link")).toBeFocused();
  const filter = await measure("search", "1 of 500 episodes");
  await expect(rows(page)).toHaveCount(1);
  console.log(`${info.project.name}: 500 episodes, list ${list} ms, filter ${filter} ms`);
  expect(list).toBeLessThan(1000);
  expect(filter).toBeLessThan(500);
});
