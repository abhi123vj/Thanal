import { expect, type Page } from "@playwright/test";
import { expectNoSidewaysScroll, seed, startAsNewUser, test } from "./helpers";

const zone = "Asia/Kolkata";
test.use({ timezoneId: zone });

const start = (page: Page) => page.getByRole("button", { name: "Start migraine" });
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

test("a chosen start is saved, and one in the future is refused", async ({ page }) => {
  await startAsNewUser(page);
  await start(page).click();
  // In the workspace, the start is corrected from the timeline.
  await page.waitForTimeout(450);
  await page.getByRole("button", { name: /^Edit the update at/ }).first().click();
  await press(page, "Choose a time");
  await page.getByLabel("Date", { exact: true }).fill(localDate(hoursAgo(-48)));
  await expect(page.getByText(/That is in the future/)).toBeVisible();
  await page.getByLabel("Date", { exact: true }).fill(localDate(hoursAgo(48)));
  await page.getByLabel("Time", { exact: true }).fill("06:15");
  await expect(page.getByRole("heading", { level: 1, name: /^Migraine since \d+ \w+, 06:15$/ })).toBeVisible();
});

test("one tap ends an episode, and it can be corrected or reversed", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", [record(hoursAgo(5))]);
  await press(page, "It's over");
  await expect(page.getByText(/^Ended \d\d:\d\d\./)).toBeVisible();
  await press(page, "Undo");
  await expect(page.getByRole("link", { name: "Update" })).toBeVisible();
  // Taps this close together in time and place count as a double tap.
  await page.waitForTimeout(450);
  await press(page, "It's over");
  await page.waitForTimeout(450); // Past the double-tap guard.
  await press(page, "Ended earlier?");
  await press(page, "2 h earlier");
  await expect(page.getByText(/^Ended .*about \d\d:\d\d\./)).toBeVisible();
  await expect(page.getByText(/Lasted about 3 h\.$/)).toBeVisible();
  await press(page, "Not sure when");
  await expect(page.getByText("Ended. The time is not recorded.")).toBeVisible();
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
  await expect(page).toHaveURL(/\/track\?id=/);
  await page.getByRole("link", { name: "Home" }).first().click();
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

/** From the tap to the first frame that shows the workspace, measured in the page. */
async function tapToWorkspace(page: Page): Promise<number> {
  await page.evaluate(() => {
    document.addEventListener("click", () => {
      const began = performance.now();
      const look = () => {
        if (!document.body.textContent?.includes("Tracking started")) return requestAnimationFrame(look);
        document.body.dataset.wait = String(performance.now() - began);
      };
      requestAnimationFrame(look);
    }, { capture: true, once: true });
  });
  await start(page).click();
  await expect(page.locator("body[data-wait]")).toHaveCount(1);
  return Number(await page.locator("body").getAttribute("data-wait"));
}

test("the workspace appears within 100 ms of the tap @timing", async ({ page }) => {
  await startAsNewUser(page);
  const waits = [await tapToWorkspace(page)];
  // The middle of five: one slow moment of a shared machine is not a slow app.
  while (waits.length < 5) {
    await page.waitForTimeout(450); // Past the double-tap guard.
    await press(page, "Undo");
    await expect(page).toHaveURL(/\/home$/);
    // Loaded anew, so that every tap is the first one on its page.
    await page.reload();
    await expect(start(page)).toBeVisible();
    waits.push(await tapToWorkspace(page));
  }
  const all = waits.map((wait) => wait.toFixed(0)).join(", ");
  test.info().annotations.push({ type: "tap to workspace, ms", description: all });
  console.log(`tap to workspace: ${all} ms`);
  const middle = waits.toSorted((a, b) => a - b)[2]!;
  expect(middle, `the middle of ${all} ms`).toBeLessThan(100);
});
