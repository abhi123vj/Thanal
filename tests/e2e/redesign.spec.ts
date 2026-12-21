import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { episode, EPISODES } from "@/features/insights/domain/fixtures";
import { expectNoSidewaysScroll, seed, startAsNewUser, test } from "./helpers";

test.use({ timezoneId: "Asia/Kolkata", hasTouch: true });

const slider = (page: Page) => page.getByRole("slider", { name: "Pain level" });
const violations = async (page: Page) => (await new AxeBuilder({ page }).analyze()).violations;

/** The slider is on the details page; quick updates use big numbers only (D-60). */
async function openSeverity(page: Page) {
  await page.getByRole("button", { name: "Start migraine" }).click();
  await page.getByRole("link", { name: /^Add more details/ }).click();
  await expect(page).toHaveURL(/\/episodes\//);
  await page.getByRole("button", { name: /^Severity/ }).click();
}

test("the slider and the numbers are one answer, and it is saved", async ({ page }) => {
  await startAsNewUser(page);
  await openSeverity(page);
  await expect(slider(page)).toHaveAttribute("aria-valuetext", "Not recorded");
  await page.waitForTimeout(450);
  // The mouse does not scroll, and the navigation covers the foot of the page.
  await page.locator('[data-slot="slider"]').evaluate((e) => e.scrollIntoView({ block: "center" }));
  const track = (await page.locator('[data-slot="slider"]').boundingBox())!;
  const y = track.y + track.height / 2;
  await page.mouse.move(track.x + track.width * 0.2, y);
  await page.mouse.down();
  await page.mouse.move(track.x + track.width * 0.6, y, { steps: 5 });
  await page.mouse.up();
  await expect(slider(page)).toHaveAttribute("aria-valuetext", "6, moderate");
  await expect(page.getByRole("button", { name: "6, moderate", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-sync]")).toHaveText("Synced");
  expect(await violations(page)).toEqual([]);
  await expectNoSidewaysScroll(page);

  await page.reload();
  await page.getByRole("button", { name: /^Severity/ }).click();
  await expect(slider(page)).toHaveAttribute("aria-valuetext", "6, moderate");
  await page.getByRole("button", { name: "6, moderate", exact: true }).click();
  await expect(slider(page)).toHaveAttribute("aria-valuetext", "Not recorded");
});

test("scrolling the page from the slider changes nothing", async ({ page }) => {
  await startAsNewUser(page);
  await openSeverity(page);
  await page.getByRole("button", { name: "4, moderate", exact: true }).click();
  await page.waitForTimeout(450);
  await page.locator('[data-slot="slider"]').scrollIntoViewIfNeeded();
  const track = (await page.locator('[data-slot="slider"]').boundingBox())!;
  const x = Math.round(track.x + track.width * 0.9);
  const y = Math.round(track.y + track.height / 2);
  const touch = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", at?: number) =>
    touch.send("Input.dispatchTouchEvent", { type, touchPoints: at === undefined ? [] : [{ x, y: at }] });
  await send("touchStart", y);
  for (let moved = 10; moved <= 120; moved += 10) await send("touchMove", y - moved);
  await send("touchEnd");
  // It did scroll, so the check below means something.
  await expect.poll(async () => (await page.locator('[data-slot="slider"]').boundingBox())!.y).toBeLessThan(track.y - 20);
  await expect(slider(page)).toHaveAttribute("aria-valuetext", "4, moderate");
  await expect(page.getByRole("button", { name: "4, moderate", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("quick logging leads to the detailed page", async ({ page }) => {
  await startAsNewUser(page);
  await page.getByRole("button", { name: "Start migraine" }).click();
  await page.getByRole("link", { name: /^Add more details/ }).click();
  await expect(page).toHaveURL(/\/episodes\//);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Possible triggers/ })).toBeVisible();
});

test("Home shows the month, and a day opens in History without entering the address", async ({ page }) => {
  await page.clock.setFixedTime("2026-12-21T06:30:00Z");
  const user = await startAsNewUser(page);
  await expect(page.getByRole("grid")).toHaveCount(0);
  await seed(user, "episodes", EPISODES);
  await expect(page.getByRole("heading", { level: 1, name: "Good afternoon" })).toBeVisible();
  await expect(page.getByText("Monday, 21 December")).toBeVisible();
  await expect(page.getByRole("list", { name: "Migraine days, last 6 months" }).getByRole("listitem")).toHaveText([
    "Jul: –no data", "Aug: –no data", "Sept: 1", "Oct: 3", "Nov: 2", "Dec: 2",
  ]);
  expect(await violations(page)).toEqual([]);
  await expectNoSidewaysScroll(page);
  // Arrow keys stay in the month.
  const day = (name: string) => page.getByRole("grid", { name: "December 2026" }).getByRole("button", { name });
  await day("1 December, other").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(day("1 December, other")).toBeFocused();
  await day("3 December, migraine").click();
  await expect(page).toHaveURL(/\/history$/);
  await expect(page.getByRole("heading", { name: "3 December 2026" })).toBeVisible();
});

test("the trend charts show what their tables say", async ({ page }) => {
  await page.clock.setFixedTime("2026-12-21T06:30:00Z");
  const user = await startAsNewUser(page);
  await seed(user, "episodes", EPISODES);
  await page.getByRole("link", { name: "Trends and patterns" }).click();
  const pain = page.getByRole("region", { name: "Pain level" });
  // The chart is its own view, loaded when it is opened.
  await pain.getByRole("tab", { name: "Over time" }).click();
  await expect(pain).toContainText("4 episodes without a severity left out.");
  await expect(pain.locator(".recharts-scatter-symbol")).toHaveCount(4);
  await pain.getByRole("button", { name: "Show as a table" }).click();
  await expect(pain.getByRole("table").locator("tbody tr")).toHaveText([
    "19 December 2026Migraine5, moderate", "31 October 2026Migraine8, severe",
    "5 October 2026HeadacheNo pain", "5 October 2026Migraine6, moderate",
  ]);
  const duration = page.getByRole("region", { name: "Duration" });
  await duration.getByRole("tab", { name: "Over time" }).click();
  await expect(duration.locator(".recharts-scatter-symbol")).toHaveCount(4);
  await duration.getByRole("button", { name: "Show as a table" }).click();
  await expect(duration.getByRole("table").locator("tbody tr").first()).toHaveText(/1 h 30 min$/);
  await duration.locator(".recharts-scatter-symbol").first().hover();
  await expect(duration.getByText("5 Oct", { exact: false }).last()).toBeVisible();

  expect(await violations(page)).toEqual([]);
  await expectNoSidewaysScroll(page);
});

test("nothing moves under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await startAsNewUser(page);
  await page.getByRole("button", { name: "Start migraine" }).click();
  const quick = page.getByRole("region", { name: "Quick update" });
  await expect(quick).toBeVisible();
  const top = async () => (await quick.boundingBox())!.y;
  const first = await top();
  await page.waitForTimeout(200);
  expect(await top()).toBe(first);
});

test.describe("on a desktop", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  test("every main page fits, with the navigation at the side", async ({ page }) => {
    const user = await startAsNewUser(page);
    await seed(user, "episodes", [...EPISODES, episode("one", ["2026-12-10", "10:00"], ["2026-12-10", "12:00"])]);
    await expect(page.getByRole("heading", { name: "Recent episodes" })).toBeVisible();
    const nav = page.getByRole("navigation", { name: "Main" });
    expect((await nav.boundingBox())!.height).toBe(800);
    for (const name of ["Home", "History", "Insights", "Settings"]) {
      await nav.getByRole("link", { name }).click();
      await expect(nav.getByRole("link", { name })).toHaveAttribute("aria-current", "page");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoSidewaysScroll(page);
      expect(await violations(page)).toEqual([]);
    }
  });

  test("the head map fits its column on the episode page", async ({ page }) => {
    const user = await startAsNewUser(page);
    await seed(user, "episodes", [episode("one", ["2026-12-10", "10:00"], ["2026-12-10", "12:00"])]);
    await page.goto("/episodes/one");
    await page.getByRole("button", { name: /^Pain location/ }).click();
    const card = (await page.getByRole("region", { name: "Pain location" }).boundingBox())!;
    await expect(page.getByRole("tab", { name: "Back" })).toBeVisible();
    const head = (await page.getByRole("group", { name: "Head from the front" }).boundingBox())!;
    expect(head.x + head.width).toBeLessThanOrEqual(card.x + card.width);
    await expect(page.getByRole("group", { name: "Head from the back" })).toBeHidden();
  });
});
