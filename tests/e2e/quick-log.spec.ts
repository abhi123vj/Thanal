import { type Browser, expect, type Page } from "@playwright/test";
import { expectNoSidewaysScroll, recordsLeft, seed, signInAgain, startAsNewUser, test, type User } from "./helpers";

const zone = "Asia/Kolkata";
test.use({ timezoneId: zone });

const start = (page: Page) => page.getByRole("button", { name: "Start migraine" });
const sheet = (page: Page) => page.getByRole("dialog");
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name }).click();
const cards = (page: Page) => page.getByRole("heading", { name: /^(Migraine|Headache|Episode) since/ });
const localDate = (at: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(at);
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000);

const record = (startAt: Date) => ({
  type: "migraine", status: "ongoing", startAt, startPrecision: "exact",
  startDate: localDate(startAt), endAt: null, endPrecision: null, endDate: null,
  timeZone: zone, painPeak: null, symptomIds: [] as string[], impact: null, notes: null,
  detailsDismissed: false,
});

/** The same person on another device: a separate browser profile. */
async function openSecondDevice(browser: Browser, user: User): Promise<Page> {
  const page = await (await browser.newContext({ timezoneId: zone })).newPage();
  await signInAgain(page, user);
  await expect(page).toHaveURL(/\/home$/);
  return page;
}

test("one tap survives closing the page at once", async ({ page, context }) => {
  await startAsNewUser(page);
  await expect(page.getByText("One tap saves the time an attack starts.")).toBeVisible();
  await expectNoSidewaysScroll(page);
  expect((await start(page).boundingBox())!.height).toBeGreaterThanOrEqual(72);

  await start(page).click();
  await page.close();
  const again = await context.newPage();
  await again.goto("/home");
  await expect(cards(again)).toHaveCount(1);
});

test("the severity numbers appear clear of the start button, also offline", async ({ page, context }) => {
  await startAsNewUser(page);
  await context.setOffline(true);
  await expect(page.getByText(/^Offline/)).toBeVisible();
  const button = (await start(page).boundingBox())!;
  await start(page).click();
  const first = page.getByRole("button", { name: "1, mild", exact: true });
  await expect.poll(async () => (await first.boundingBox())!.y).toBeGreaterThan(button.y + button.height);
});

test("a double tap creates one episode and leaves the sheet open", async ({ page }) => {
  await startAsNewUser(page);
  await start(page).dblclick();
  await expect(sheet(page)).toBeVisible();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await press(page, "Done");
  await expect(cards(page)).toHaveCount(1);
});

test("undo removes the new episode", async ({ page }) => {
  const user = await startAsNewUser(page);
  await start(page).click();
  await press(page, "Undo");
  await expect(sheet(page)).toBeHidden();
  await expect(cards(page)).toHaveCount(0);
  await expect(start(page)).toBeFocused();
  await expect.poll(() => recordsLeft(user)).toEqual(["profile"]);
});

test("severity, symptoms, type and an earlier start save as they are tapped", async ({ page }) => {
  await startAsNewUser(page);
  await start(page).click();
  // Three taps after the first, and no Done needed.
  await press(page, "7, severe");
  await press(page, "Nausea");
  await press(page, "Sensitivity to light");
  await press(page, "Not a migraine?");
  await press(page, "Headache");
  await press(page, "Started earlier?");
  await press(page, "1 h earlier");
  await expect(page.getByText(/^Started (\d+ \w+, )?about \d\d:\d\d\.$/)).toBeVisible();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: /^Headache since .*about/ })).toBeVisible();
  await press(page, "Update");
  await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(0);
  for (const name of ["7, severe", "Nausea", "Sensitivity to light"]) {
    await expect(page.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
  }
});

test("a chosen start is saved, and one in the future is refused", async ({ page }) => {
  await startAsNewUser(page);
  await start(page).click();
  await press(page, "Started earlier?");
  await press(page, "Choose a time");
  await page.getByLabel("Date").fill(localDate(hoursAgo(-48)));
  await expect(page.getByText(/That is in the future/)).toBeVisible();
  await page.getByLabel("Date").fill(localDate(hoursAgo(48)));
  await page.getByLabel("Time").fill("06:15");
  await expect(page.getByText(/^Started \d+ \w+, 06:15\.$/)).toBeVisible();
});

test("one tap ends an episode, and it can be corrected or reversed", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", [record(hoursAgo(5))]);
  await press(page, "It's over");
  await expect(page.getByText(/^Ended \d\d:\d\d\./)).toBeVisible();
  await press(page, "Undo");
  await expect(page.getByRole("button", { name: "Update" })).toBeVisible();
  // Taps this close together in time and place count as a double tap.
  await page.waitForTimeout(450);
  await press(page, "It's over");
  await press(page, "Ended earlier?");
  await press(page, "2 h earlier");
  await expect(page.getByText(/^Ended .*about \d\d:\d\d\./)).toBeVisible();
  await expect(page.getByText("3 h", { exact: false })).toBeVisible();
  await press(page, "Not sure when");
  await expect(page.getByText("Ended. The time is not recorded. Saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Recent episodes" })).toBeVisible();
  await expect(cards(page)).toHaveCount(0);
});

test("several ongoing episodes, one open for more than 72 hours", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", [record(hoursAgo(80)), record(hoursAgo(3))]);
  await expect(cards(page)).toHaveCount(2);
  await expect(page.getByText("Is this still going on?")).toHaveCount(1);
  await expectNoSidewaysScroll(page);
  await press(page, "Still going");
  await expect(page.getByText("Is this still going on?")).toHaveCount(0);
  await press(page, "Start another");
  await press(page, "Done");
  await expect(cards(page)).toHaveCount(3);
  // The long one is last, still open, and still quiet after a reload.
  await page.reload();
  await expect(cards(page)).toHaveCount(3);
  await expect(page.getByText("Is this still going on?")).toHaveCount(0);
});

test("details are offered for one recent episode, and can be declined for good", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", [
    { ...record(hoursAgo(30)), status: "ended" },
    { ...record(hoursAgo(24 * 9)), status: "ended" },
  ]);
  await expect(page.getByText("Add details when you feel up to it")).toBeVisible();
  await press(page, "Don't ask for this one");
  await expect(page.getByText("Add details when you feel up to it")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Recent episodes" })).toBeVisible();
  await expect(page.getByText("Add details when you feel up to it")).toHaveCount(0);
});

test("everything works by keyboard", async ({ page }) => {
  await startAsNewUser(page);
  await start(page).focus();
  await page.keyboard.press("Enter");
  await expect(sheet(page)).toBeVisible();
  // A second Enter must not reach Undo.
  await page.keyboard.press("Enter");
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Undo" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("slider", { name: "Pain level" })).toBeFocused();
  for (const name of ["1, mild", "2, mild"]) {
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name })).toBeFocused();
  }
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "2, mild" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Start another" })).toBeFocused();
  await page.getByRole("button", { name: "It's over" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/^Ended \d\d:\d\d\./)).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Ended earlier?" })).toBeFocused();
});

test("an episode logged offline syncs once, and a second device sees it", async ({ page, context, browser }) => {
  const user = await startAsNewUser(page);
  await expect(start(page)).toBeVisible();
  await context.setOffline(true);
  await start(page).click();
  await press(page, "8, severe");
  await expect(page.getByText("Saved on this device. Will sync.")).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible({ timeout: 20_000 });

  const other = await openSecondDevice(browser, user);
  await expect(cards(other)).toHaveCount(1);
  await expect(other.getByRole("link", { name: /Severity 8/ })).toHaveCount(1);
  // An edit there appears here.
  await press(other, "It's over");
  await press(page, "Done");
  await expect(cards(page)).toHaveCount(0);
  await other.context().close();
});

test("the sheet appears within 100 ms of the tap @timing", async ({ page }) => {
  await startAsNewUser(page);
  await page.evaluate(() => {
    document.addEventListener("click", () => {
      const began = performance.now();
      const look = () => {
        if (!document.querySelector('[role="dialog"]')) return requestAnimationFrame(look);
        document.body.dataset.wait = String(performance.now() - began);
      };
      requestAnimationFrame(look);
    }, { capture: true, once: true });
  });
  await start(page).click();
  await expect(page.locator("body[data-wait]")).toHaveCount(1);
  const wait = Number(await page.locator("body").getAttribute("data-wait"));
  test.info().annotations.push({ type: "tap to sheet, ms", description: wait.toFixed(0) });
  console.log(`tap to sheet: ${wait.toFixed(0)} ms`);
  expect(wait).toBeLessThan(100);
});
