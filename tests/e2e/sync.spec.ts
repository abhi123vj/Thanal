import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { expectNoSidewaysScroll, recordsLeft, seed, startAsNewUser, test } from "./helpers";

/** The cloud sync indicator (D-64). */
const pill = (page: Page) => page.locator("[data-sync]");
const synced = (page: Page) =>
  expect(pill(page)).toHaveText("Synced", { timeout: 20_000 });
const start = (page: Page) => page.getByRole("button", { name: "Start migraine" });
/** The requests that carry changes to Firestore. */
const WRITES = /Firestore\/Write\/channel/;
const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) {
    await page.screenshot({ path: `${process.env.SHOTS}/${test.info().project.name}-${name}.png` });
  }
};

test("says synced once loaded, explains itself, and works by keyboard", async ({ page }) => {
  await startAsNewUser(page);
  await synced(page);
  await expectNoSidewaysScroll(page);
  await shot(page, "synced");
  await pill(page).focus();
  await page.keyboard.press("Enter");
  const details = page.getByRole("dialog", { name: "Sync details" });
  await expect(details.getByText("All changes synced.")).toBeVisible();
  await expect(details.getByText(/^Last synced: \d{1,2}:\d\d/)).toBeVisible();
  await page.waitForTimeout(200); // The fade changes the contrast.
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await shot(page, "synced-open");
  await page.keyboard.press("Escape");
  await expect(details).toHaveCount(0);
  await expect(pill(page)).toBeFocused();
  for (const path of ["/history", "/insights", "/settings"]) {
    await page.goto(path);
    await synced(page);
    await expectNoSidewaysScroll(page);
  }
});

test("rapid taps on a stuck network stay unsynced until the server answers", async ({ page }) => {
  test.setTimeout(60_000); // Ten seconds of it are the wait for "Waiting for connection".
  await startAsNewUser(page);
  await synced(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(WRITES, async (route) => {
    await held;
    await route.continue().catch(() => undefined);
  });
  await start(page).click();
  await page.waitForTimeout(450); // Past the double-tap guard.
  for (const name of ["5, moderate", "6, moderate", "7, severe"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(pill(page)).toHaveText("Syncing…");
  }
  await shot(page, "syncing");
  await expect(page.getByText(/\bsaved\b/i)).toHaveCount(0);
  await expect(pill(page)).toHaveText("Waiting for connection", { timeout: 15_000 });
  release();
  await synced(page);
});

test("a deletion counts as unsynced until the server has it", async ({ page, context }) => {
  const user = await startAsNewUser(page);
  await start(page).click();
  await synced(page);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(pill(page)).toHaveText("Waiting for connection");
  await pill(page).click();
  await expect(page.getByText(/^Your changes are saved on this device/)).toBeVisible();
  await shot(page, "waiting-open");
  await context.setOffline(false);
  await synced(page);
  expect(await recordsLeft(user)).toEqual(["profile"]);
});

test("changes left when the page closes are sent once by the next visit", async ({ page, context }) => {
  const user = await startAsNewUser(page);
  await synced(page);
  await page.route(WRITES, (route) => route.abort());
  await start(page).click();
  await expect(page).toHaveURL(/\/track\?id=/);
  await page.reload();
  await expect(pill(page)).not.toHaveText("Synced");
  await page.waitForTimeout(1500);
  await expect(pill(page)).not.toHaveText("Synced");
  await page.close();
  const next = await context.newPage();
  await next.goto("/home");
  await synced(next);
  expect((await recordsLeft(user)).sort()).toEqual(["episodes", "profile"]);
  await expect(next.getByRole("button", { name: "It's over" })).toHaveCount(1);
});

test("a change refused after the page closed is not lost in silence", async ({ page, context }) => {
  // A device clock three days fast: the rules refuse the start.
  await page.clock.install({ time: new Date(Date.now() + 3 * 86_400_000) });
  await startAsNewUser(page);
  await page.route(WRITES, (route) => route.abort());
  await start(page).click();
  await expect(page).toHaveURL(/\/track\?id=/);
  await page.waitForTimeout(500);
  await page.close();
  const next = await context.newPage();
  await next.goto("/home");
  await expect(pill(next)).toHaveText("Sync needs attention", { timeout: 20_000 });
  // Still there after another refresh.
  await next.reload();
  await expect(pill(next)).toHaveText("Sync needs attention", { timeout: 20_000 });
  await pill(next).click();
  await expect(next.getByText("The server did not accept 1 change.")).toBeVisible();
  await next.waitForTimeout(200);
  expect((await new AxeBuilder({ page: next }).analyze()).violations).toEqual([]);
  await shot(next, "failed-open");
});

test("stays put on a desktop, at the foot of the navigation", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const user = await startAsNewUser(page);
  await synced(page);
  await seed(user, "medications", [
    { name: "Example", category: "acute", usualDose: null, archived: false, startedOn: null, stoppedOn: null },
  ]);
  const before = await pill(page).boundingBox();
  expect(before!.x + before!.width).toBeLessThan(240);
  expect(before!.y + before!.height).toBeLessThanOrEqual(800);
  await page.mouse.wheel(0, 600);
  await page.getByRole("link", { name: "Insights" }).first().click();
  await synced(page);
  expect(await pill(page).boundingBox()).toEqual(before);
  await shot(page, "desktop");
});

test("keeps still under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await startAsNewUser(page);
  await synced(page);
  await page.route(WRITES, () => undefined);
  await start(page).click();
  await expect(pill(page)).toHaveText("Syncing…");
  await expect(pill(page).locator("svg")).toHaveCSS("animation-name", "none");
});
