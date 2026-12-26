import { type Browser, expect, type Page } from "@playwright/test";
import {
  expectNoSidewaysScroll, recordsLeft, seed, signInAgain, startAsNewUser, test, type User,
} from "./helpers";

/** The active migraine workspace (D-60). */

const zone = "Asia/Kolkata";
test.use({ timezoneId: zone });

const start = (page: Page) => page.getByRole("button", { name: "Start migraine" });
const press = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" }).click();
const tab = (page: Page, name: RegExp) => page.getByRole("tab", { name }).click();
const cards = (page: Page) => page.getByRole("heading", { name: /^(Migraine|Headache|Episode) since/ });
const entries = (page: Page) => page.getByRole("region", { name: "So far" }).getByRole("listitem");
const localDate = (at: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(at);
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000);
const shot = (page: Page, name: string) =>
  process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }) : undefined;

const record = (startAt: Date, change: Record<string, unknown> = {}) => ({
  type: "migraine", status: "ongoing", startAt, startPrecision: "exact",
  startDate: localDate(startAt), endAt: null, endPrecision: null, endDate: null,
  timeZone: zone, painPeak: null, symptomIds: [] as string[], impact: null, notes: null,
  detailsDismissed: false, ...change,
});

async function openSecondDevice(browser: Browser, user: User): Promise<Page> {
  const page = await (await browser.newContext({ timezoneId: zone })).newPage();
  await signInAgain(page, user);
  await expect(page).toHaveURL(/\/home$/);
  return page;
}

test("one tap starts tracking, with nothing asked and no dialog", async ({ page }) => {
  await startAsNewUser(page);
  await start(page).click();
  await expect(page).toHaveURL(/\/track\?id=[\w-]+$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText(/^Tracking started \d\d:\d\d\.$/)).toBeVisible();
  await expect(page.locator("[data-sync]")).toHaveText("Synced");
  await expect(page.getByRole("heading", { level: 1, name: /^Migraine since \d\d:\d\d$/ })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await shot(page, "01-started");

  // Nothing else is needed: Home shows it as ongoing, also after a reload.
  await page.getByRole("link", { name: "Home" }).first().click();
  await expect(cards(page)).toHaveCount(1);
  await page.reload();
  await expect(cards(page)).toHaveCount(1);
});

test("a double tap creates one episode", async ({ page }) => {
  const user = await startAsNewUser(page);
  await start(page).dblclick();
  await expect(page).toHaveURL(/\/track\?id=/);
  await expect(page.locator("[data-sync]")).toHaveText("Synced");
  await expect.poll(async () => (await recordsLeft(user)).sort()).toEqual(["episodes", "profile"]);
  await page.goto("/home");
  await expect(cards(page)).toHaveCount(1);
});

test("undo removes the new episode, and Home says so", async ({ page }) => {
  const user = await startAsNewUser(page);
  await start(page).click();
  await press(page, "Undo");
  await expect(page).toHaveURL(/\/home$/);
  await expect(cards(page)).toHaveCount(0);
  await expect(start(page)).toBeFocused();
  await expect.poll(() => recordsLeft(user)).toEqual(["profile"]);
});

test("pain, places, symptoms and a note are saved as tapped, and persist", async ({ page }) => {
  await startAsNewUser(page);
  await start(page).click();
  await page.waitForTimeout(450); // Past the double-tap guard.
  await press(page, "7, severe");
  await expect(page.getByText(/^Noted at \d\d:\d\d\.$/)).toBeVisible();

  await tab(page, /^Where/);
  await page.getByRole("button", { name: "Left temple" }).click();
  await page.getByRole("button", { name: "Forehead" }).click();
  await shot(page, "02-where");

  await tab(page, /^Symptoms/);
  await press(page, "Nausea");
  await press(page, "Sensitivity to light");
  await shot(page, "03-symptoms");

  await tab(page, /^Note/);
  await page.getByLabel("What's happening?").fill("Lying down in a dark room");
  await press(page, "Add note");
  await expect(page.getByText("Note added.")).toBeVisible();

  // Taps a few minutes apart form one update.
  await expect(entries(page)).toHaveCount(2);
  const update = entries(page).nth(1);
  await expect(update).toContainText("Pain 7, severe");
  await expect(update).toContainText("Nausea, Sensitivity to light");
  await expect(update).toContainText("Left temple, Forehead");
  await expect(update).toContainText("Lying down in a dark room");
  await expect(page.locator("[data-sync]")).toHaveText("Synced");
  await shot(page, "04-timeline");

  await page.reload();
  await expect(entries(page)).toHaveCount(2);
  await expect(entries(page).nth(1)).toContainText("Pain 7, severe");
  await expect(page.getByRole("tab", { name: /^Where ?2$/ })).toBeVisible();
  await expect(page.getByRole("tab", { name: /^Symptoms ?2$/ })).toBeVisible();
  // Earlier choices are kept, and still shown as chosen.
  await tab(page, /^Symptoms/);
  await expect(page.getByRole("button", { name: "Nausea", exact: true })).toHaveAttribute("aria-pressed", "true");
  // After a reload, a pain tap is a new update: it does not change the first.
  await tab(page, /^Pain/);
  await expect(page.getByText(/^Last noted: 7, severe at \d\d:\d\d\.$/)).toBeVisible();
  await press(page, "4, moderate");
  await expect(entries(page)).toHaveCount(3);
  await expect(entries(page).nth(1)).toContainText("Pain 7, severe");
  await expect(entries(page).nth(2)).toContainText("Pain 4, moderate");
});

test("an earlier update is corrected or removed without touching the others", async ({ page }) => {
  const user = await startAsNewUser(page);
  const began = hoursAgo(3);
  await seed(user, "episodes", [
    record(began, {
      painPeak: 8,
      updates: [
        { id: "u1", at: hoursAgo(2.5), pain: 5, symptomIds: [], painLocationIds: [], note: null },
        { id: "u2", at: hoursAgo(1), pain: 8, symptomIds: ["nausea"], painLocationIds: [], note: null },
      ],
    }),
  ]);
  await page.getByRole("link", { name: "Update", exact: true }).click();
  await expect(entries(page)).toHaveCount(3);
  await entries(page).nth(2).getByRole("button", { name: /^Edit the update/ }).click();
  await entries(page).nth(2).getByRole("button", { name: "6, moderate" }).click();
  await entries(page).nth(2).getByLabel("Note").fill("Took a nap");
  await shot(page, "05-edit-update");
  await press(page, "Save update");
  await expect(page.getByText("Update changed.")).toBeVisible();
  await expect(entries(page).nth(2)).toContainText("Pain 6, moderate");
  await expect(entries(page).nth(2)).toContainText("Took a nap");
  await expect(entries(page).nth(1)).toContainText("Pain 5, moderate");
  // The worst pain follows the correction.
  await expect(page.getByRole("tab", { name: /^Pain ?6$/ })).toBeVisible();

  await entries(page).nth(1).getByRole("button", { name: /^Edit the update/ }).click();
  await press(page, "Remove this update");
  await expect(page.getByText("Update removed.")).toBeVisible();
  await expect(entries(page)).toHaveCount(2);
  await page.reload();
  await expect(entries(page)).toHaveCount(2);
  await expect(entries(page).nth(1)).toContainText("Took a nap");
});

test("medication is one tap for a known one, and appears in the timeline", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "medications", [
    { id: "m1", name: "Example tablet", category: "acute", usualDose: "1 tablet", archived: false },
  ]);
  await start(page).click();
  await page.waitForTimeout(450);
  await tab(page, /^Medication/);
  await press(page, "Took Example tablet, 1 tablet, now");
  await expect(page.getByText(/^Example tablet logged, \d{1,2}:\d\d.*\./)).toBeVisible();
  await expect(page.getByRole("tab", { name: /^Medication ?1$/ })).toBeVisible();
  await expect(entries(page).filter({ hasText: "Example tablet" })).toHaveCount(1);
  await shot(page, "06-medication");
  await page.reload();
  await expect(entries(page).filter({ hasText: "Example tablet" })).toHaveCount(1);
  // The full form is still there for another medication or time.
  await tab(page, /^Medication/);
  await press(page, "Another medication, or another time");
  await expect(page.getByRole("dialog", { name: "Log medication" })).toBeVisible();
});

test("last time's choices are offered, never assumed", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", [
    record(hoursAgo(50), {
      status: "ended", endAt: hoursAgo(45), endPrecision: "exact", endDate: localDate(hoursAgo(45)),
      symptomIds: ["nausea", "dizziness"], painLocationIds: ["eye_right"],
    }),
  ]);
  await start(page).click();
  await page.waitForTimeout(450);
  await tab(page, /^Symptoms/);
  await expect(page.getByText("Last time: Nausea, Dizziness")).toBeVisible();
  await expect(page.getByRole("button", { name: "Nausea", exact: true })).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Add Nausea, Dizziness, as last time" }).click();
  await expect(page.getByRole("button", { name: "Nausea", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Last time: Nausea, Dizziness")).toHaveCount(0);
  await tab(page, /^Where/);
  await expect(page.getByText("Last time: Around the right eye")).toBeVisible();
});

test("ending, correcting an estimated end, and reviewing", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", [record(hoursAgo(5), { painPeak: 6, symptomIds: ["nausea"] })]);
  await page.getByRole("link", { name: "Update", exact: true }).click();
  await expect(page.getByText("Nothing ends by itself.", { exact: false })).toBeVisible();
  await press(page, "It's over");
  await expect(page.getByRole("heading", { name: "Review" })).toBeVisible();
  await expect(page.getByText(/^Ended (\d+ \w+, )?\d\d:\d\d\./)).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: "6, moderate" })).toBeVisible();
  await page.waitForTimeout(450);
  await press(page, "Ended earlier?");
  await press(page, "2 h earlier");
  await expect(page.getByText(/^Ended (\d+ \w+, )?about \d\d:\d\d\. Lasted about 3 h/)).toBeVisible();
  await shot(page, "07-review");
  await page.reload();
  // After a reload the end can still be corrected, from the timeline.
  await expect(page.getByRole("heading", { name: "Review" })).toBeVisible();
  await expect(page.getByText(/^Ended (\d+ \w+, )?about \d\d:\d\d\./)).toBeVisible();
  await press(page, "Not sure when");
  await expect(page.getByText("Ended. The time is not recorded.")).toBeVisible();
  // What only makes sense once it has passed, and all of it optional (D-70).
  await press(page, "Stayed in bed");
  await press(page, "8, severe");
  await expect(page.getByRole("definition").filter({ hasText: "8, severe" })).toBeVisible();
  await shot(page, "08-questions");
  await expectNoSidewaysScroll(page);
  await page.getByRole("link", { name: "Done" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(cards(page)).toHaveCount(0);
});

test("more details are one link away, and show the updates", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", [
    record(hoursAgo(2), {
      painPeak: 5,
      updates: [{ id: "u1", at: hoursAgo(1), pain: 5, symptomIds: [], painLocationIds: [], note: "Cold pack" }],
    }),
  ]);
  await page.getByRole("link", { name: "Update", exact: true }).click();
  await page.getByRole("link", { name: /^Add more details/ }).click();
  await expect(page).toHaveURL(/\/episodes\/[\w-]+$/);
  // The timeline is open on the episode's page.
  await expect(page.getByRole("region", { name: "Timeline" }).getByText("Cold pack")).toBeVisible();
  await page.getByRole("link", { name: "Add an update" }).click();
  await expect(page).toHaveURL(/\/track\?id=/);
});

test("overlapping episodes each have their own workspace", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", [record(hoursAgo(3))]);
  await press(page, "Start another");
  await expect(page).toHaveURL(/\/track\?id=/);
  await page.waitForTimeout(450);
  await press(page, "3, mild");
  await page.goto("/home");
  await expect(cards(page)).toHaveCount(2);
});

test("a change made offline is kept, and syncs to another device", async ({ page, context, browser }) => {
  const user = await startAsNewUser(page);
  await expect(start(page)).toBeVisible();
  // Offline, the workspace opens from the service worker's copy.
  await page.waitForFunction(() => navigator.serviceWorker?.controller !== null, null, { timeout: 15_000 });
  await expect
    .poll(() => page.evaluate(async () => Boolean(await (await caches.open("thanal-pages-2")).match("/track"))), { timeout: 15_000 })
    .toBe(true);
  await context.setOffline(true);
  await start(page).click();
  await page.waitForTimeout(450);
  await press(page, "8, severe");
  await expect(page.locator("[data-sync]")).toHaveText("Waiting for connection");
  await context.setOffline(false);
  await expect(page.locator("[data-sync]")).toHaveText("Synced", { timeout: 20_000 });
  const other = await openSecondDevice(browser, user);
  await other.getByRole("link", { name: "Update", exact: true }).click();
  await expect(entries(other).filter({ hasText: "Pain 8, severe" })).toHaveCount(1);
  await other.context().close();
});

test("a change the server refuses is kept in view, and can be discarded", async ({ page }) => {
  // A device clock three days fast: the app saves the start, the rules refuse it.
  await page.clock.install({ time: new Date(Date.now() + 3 * 86_400_000) });
  await startAsNewUser(page);
  await start(page).click();
  // Past the double-tap guard: "Discard" appears where the start button was.
  await page.waitForTimeout(450);
  const indicator = page.getByRole("button", { name: "Sync needs attention" });
  await expect(indicator).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/did not accept/)).toHaveCount(0);
  // It follows the page down, unlike the quiet states.
  await page.mouse.wheel(0, 500);
  await expect(indicator).toBeInViewport();
  await shot(page, "09-refused");
  await indicator.click();
  const details = page.getByRole("dialog", { name: "Sync details" });
  await expect(details.getByText("The server did not accept 1 change.")).toBeVisible();
  await shot(page, "10-refused-open");
  // Trying again sends it again; the server still refuses it.
  await details.getByRole("button", { name: "Try again" }).click();
  await expect(indicator).toBeVisible({ timeout: 15_000 });
  await indicator.click();
  await details.getByRole("button", { name: "Discard" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Discard" }).click();
  await expect(indicator).toHaveCount(0);
});

test("works by keyboard, and the first Enter after starting reaches nothing", async ({ page }) => {
  await startAsNewUser(page);
  await start(page).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/track\?id=/);
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-sync]")).toHaveText("Synced");
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
  await page.getByRole("tab", { name: /^Pain/ }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: /^Where/ })).toHaveAttribute("aria-selected", "true");
});

test("fits a desktop screen in two columns", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await startAsNewUser(page);
  await start(page).click();
  await expect(page.locator("[data-sync]")).toHaveText("Synced");
  const quick = await page.getByRole("region", { name: "Quick update" }).boundingBox();
  const timeline = await page.getByRole("region", { name: "So far" }).boundingBox();
  expect(timeline!.x).toBeGreaterThan(quick!.x + quick!.width - 1);
  await shot(page, "08-desktop");
});
