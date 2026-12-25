import AxeBuilder from "@axe-core/playwright";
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
    name: `${spoken(inLastMonth(2))}, migraine and other headache, 2 episodes, 1 migraine, 1 other, highest severity 8, 11 h recorded, 1 dose`,
    exact: true,
  });
  await expect(both.locator("[data-count]")).toHaveAttribute("data-count", "2");
  await expect(both.locator("[data-mark]")).toHaveAttribute("data-mark", "both");
  const carried = month.getByRole("button", { name: `${spoken(inLastMonth(1))}, other headache, 1 episode, highest severity 4, 1 day recorded`, exact: true });
  const box = (await carried.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);

  // A deeper tint for worse pain, and none when it was not recorded.
  const tint = (day: typeof both) => day.evaluate((b) => getComputedStyle(b).backgroundColor);
  const untinted = month.getByRole("button", { name: `${spoken(inLastMonth(15))}, migraine, 1 episode, 3 h recorded`, exact: true });
  expect(await tint(untinted)).toBe("rgba(0, 0, 0, 0)");
  expect(await tint(both)).not.toBe(await tint(carried));
  await expect(page.getByText("shows its worst pain on each of them")).toBeVisible();

  // Filled against hollow, whatever the colours are.
  const fill = (day: typeof both) => day.locator("[data-mark] circle").evaluate((c) => getComputedStyle(c).fill);
  expect(await fill(month.getByRole("button", { name: `${spoken(inLastMonth(15))}, migraine, 1 episode, 3 h recorded`, exact: true }))).not.toBe("none");
  expect(await fill(carried)).toBe("none");
  // The open episode is marked on its start day only.
  await expect(month.getByRole("button", { name: `${spoken(inLastMonth(19))}, nothing recorded`, exact: true })).toBeVisible();

  await both.click();
  await expect(both).toHaveAttribute("aria-pressed", "true");
  await expect(rows(page)).toHaveCount(2);
  await expect(page.getByText("1 of them started on an earlier day.")).toBeVisible();
  await expect(page.getByText("8 of 10, severe")).toBeVisible();
  await expect(page.getByText("Test tablet · 1 dose")).toBeVisible();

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
  const severity = page.getByLabel("Severity", { exact: true });
  await severity.selectOption({ label: "Severity not recorded" });
  await expect(rows(page)).toHaveCount(1);
  await severity.selectOption({ label: "No pain (0)" });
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
  await expect(severity).toHaveValue("");

  // One filter can be taken away by itself.
  await page.getByLabel("Status").selectOption("Ongoing");
  await expect(rows(page)).toHaveCount(1);
  await page.getByLabel("Medication used").selectOption("Test tablet");
  await expect(page.getByText("Nothing matches these filters.")).toBeVisible();
  await page.getByRole("button", { name: "Remove filter: Ongoing" }).click();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText("Test tablet");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.getByLabel("Symptom", { exact: true }).selectOption("Ringing ears");
  await expect(rows(page)).toHaveCount(1);
  await page.getByRole("button", { name: "Clear filters" }).click();

  // An unknown length is not a short one: the ongoing episode comes last.
  await page.getByLabel("Sort by").selectOption("Longest");
  await expect(rows(page).first()).toContainText("Not sure");
  await expect(rows(page).last()).toContainText("Ongoing");
  await page.getByLabel("Sort by").selectOption("Highest severity");
  await expect(rows(page).first()).toContainText("8, severe");
  await page.getByLabel("Sort by").selectOption("Most recent");

  // The one carried over from the month before is in this range too.
  await page.getByLabel("Dates", { exact: true }).selectOption("Choose dates");
  await page.getByLabel("From", { exact: true }).fill(inLastMonth(1));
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
  const doses = page.getByRole("region", { name: "Doses" });
  await expect(doses.getByRole("status")).toHaveText("40 doses");
  await expect(page.getByRole("region", { name: "What you took" })).toContainText("20 doses on 20 days");
  await expect(doses.getByRole("heading", { level: 2 }).first()).toHaveText(en.month(monthOf(today)));
  await expect(page.getByText("Showing 30 of 40")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await page.getByRole("button", { name: "Show more" }).click();
  await expect(page.getByRole("button", { name: "Show more" })).toBeHidden();
  await expect(doses.getByRole("listitem").nth(30).getByRole("button").first()).toBeFocused();
  await page.getByLabel("Medication", { exact: true }).and(page.locator("select")).selectOption("Test tablet");
  await expect(doses.getByRole("status")).toHaveText("20 doses");
  await page.getByLabel("Dates", { exact: true }).selectOption("Last 30 days");
  await expect(doses.getByRole("status")).toHaveText("15 doses");

  // Without a connection, what is on this device is not called a full history.
  await context.setOffline(true);
  await expect(page.getByText("Older records may be missing until you are online.")).toBeVisible();
});

test("the summary counts days once, follows its dates, and hands them on", async ({ page }) => {
  const user = await startAsNewUser(page);
  await openHistory(page);
  const summary = page.getByRole("region", { name: "Summary" });
  await expect(summary).toContainText("Nothing recorded in these dates.");
  await seed(user, "episodes", [
    // Two on one day.
    episode(addDays(today, -3), { painPeak: 8 }),
    episode(addDays(today, -3), {
      startAt: toInstant(addDays(today, -3), "20:00", zone),
      endAt: toInstant(addDays(today, -3), "21:00", zone),
      painPeak: 2,
    }),
    episode(addDays(today, -5), { status: "ongoing", endAt: null, endDate: null, endPrecision: null, painPeak: 5 }),
    episode(addDays(today, -60)),
  ]);
  await seed(user, "medicationLogs", [dose(addDays(today, -3), "Test tablet"), dose(addDays(today, -3), "Other pill")]);
  const figure = (name: string) => summary.locator("dl > div").filter({ has: page.getByText(name, { exact: true }) });
  await expect(figure("Migraine days")).toHaveText(
    "Migraine days2at least: 1 episode has no end recorded, so only the first day is counted",
  );
  await expect(figure("Episodes")).toHaveText("Episodes3");
  await expect(figure("Recorded time")).toBeHidden();
  await summary.getByRole("button", { name: "More figures" }).click();
  await expect(figure("Average severity")).toContainText("5.0");
  // The ongoing one has no length yet.
  await expect(figure("Recorded time")).toHaveText("Recorded time4 hfrom 2 of 3 episodes");
  await expect(figure("Days with medication for attacks")).toHaveText("Days with medication for attacks1");

  await summary.getByLabel("Dates of the summary").and(page.locator("select")).selectOption("Last 90 days");
  await expect(figure("Migraine days")).toContainText("Migraine days3");
  await expect(summary).toContainText("Your first record is from");
  await summary.getByLabel("Dates of the summary").and(page.locator("select")).selectOption("Choose dates");
  await summary.getByLabel("First day").fill(addDays(today, -4));
  await expect(figure("Episodes")).toHaveText("Episodes2");
  await expect(figure("Average severity")).toContainText("Needs 3 episodes");
  await expectNoSidewaysScroll(page);

  await summary.getByRole("link", { name: "Report for your doctor" }).click();
  await expect(page).toHaveURL(/\/reports$/);
  await expect(page.getByLabel("First day")).toHaveValue(en.fieldDate(addDays(today, -4)));
});

test("the calendar jumps to any month and back to today", async ({ page }) => {
  await startAsNewUser(page);
  await openHistory(page);
  await page.getByRole("button", { name: en.month(monthOf(today)) }).click();
  await page.getByRole("button", { name: "Previous year" }).click();
  const target = `${addMonths(monthOf(today), -12).slice(0, 4)}-03`;
  await page.getByRole("button", { name: en.month(target) }).click();
  await expect(page.getByRole("heading", { name: en.month(target), exact: true })).toBeVisible();
  await expect(page.getByText("Nothing recorded this month")).toBeVisible();
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await expect(page.getByRole("heading", { name: en.month(monthOf(today)), exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: en.date(today) })).toBeVisible();
});

test("an episode reads as a timeline, keeps what has no time apart, and goes back to History", async ({ page }) => {
  const user = await startAsNewUser(page);
  const day = addDays(today, -1);
  const update = (id: string, time: string, pain: number, note: string | null = null) => ({
    id, at: toInstant(day, time, zone), pain, symptomIds: [], painLocationIds: [], note,
  });
  await seed(user, "episodes", [
    episode(day, {
      id: "e1", painPeak: 7, symptomIds: ["nausea"],
      updates: [update("u1", "09:30", 7), update("u2", "11:00", 3, "Easing")],
    }),
  ]);
  await seed(user, "medicationLogs", [
    dose(day, "Test tablet", { episodeId: "e1", effect: "good" }),
    dose(day, "Other pill", { episodeId: "e1", takenPrecision: "dateOnly", takenAt: toInstant(day, "12:00", zone) }),
  ]);
  await openHistory(page);
  await page.getByRole("tab", { name: "List" }).click();
  await rows(page).getByRole("link").click();
  const timeline = page.getByRole("region", { name: "Timeline" });
  await expect(timeline.getByRole("list").first().getByRole("listitem")).toHaveText([
    /09:00.*Started/, /09:30.*Pain 7, severe/, /10:00.*Test tablet.*Did it help\? Yes/,
    /11:00.*Pain 3, mild.*Down from 7.*Easing/, /12:00.*Ended/,
  ]);
  // No noon is invented for the dose without a time.
  await expect(timeline.getByRole("list").last().getByRole("listitem")).toHaveText([
    "Symptoms: Nausea", `Other pill, 1 tablet, ${en.date(day)}`,
  ]);
  await expectNoSidewaysScroll(page);
  await page.getByRole("link", { name: "History" }).first().click();
  await expect(page).toHaveURL(/\/history$/);
  await expect(page.getByRole("tab", { name: "List" })).toHaveAttribute("aria-selected", "true");
});

test("History passes the accessibility checks", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seedAFew(user);
  await openHistory(page);
  await page.getByRole("button", { name: "Previous month" }).click();
  for (const view of ["Calendar", "List", "Medication"]) {
    await page.getByRole("tab", { name: view }).click();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  await page.goto("/episodes/e1");
  await expect(page.getByRole("region", { name: "Timeline" })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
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
