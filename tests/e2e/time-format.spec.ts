import { expect } from "@playwright/test";
import { expectNoSidewaysScroll, seed, startAsNewUser, test } from "./helpers";

const zone = "Asia/Kolkata";
test.use({ timezoneId: zone, clock: null });

const ended = {
  type: "migraine", status: "ended", startAt: new Date("2026-12-20T08:00:00Z"), startPrecision: "exact",
  startDate: "2026-12-20", endAt: new Date("2026-12-20T11:20:00Z"), endPrecision: "exact",
  endDate: "2026-12-20", timeZone: zone, painPeak: 5, symptomIds: [], impact: null, notes: null,
  detailsDismissed: true,
};

test("times are 12-hour until 24-hour is chosen, which lasts", async ({ page, context }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", [ended]);
  await expect(page.getByText("20 December 2026, 1:30 PM")).toBeVisible();
  await expect(page.getByText(/3 h 20 min/).first()).toBeVisible();

  await page.goto("/settings?section=preferences");
  await page.getByRole("radio", { name: /^24-hour/ }).check();
  await page.goto("/home");
  await expect(page.getByText("20 December 2026, 13:30")).toBeVisible();
  await page.goto("/settings?section=preferences");
  await expect(page.getByRole("radio", { name: /^24-hour/ })).toBeChecked();
  const kept = (await context.cookies()).find((c) => c.name === "thanal-time-format");
  expect(kept?.value).toBe("24");
  expect(kept!.expires).toBeGreaterThan(Date.now() / 1000 + 300 * 86_400);
});

test("a date and a time are chosen from the app's own panels", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", [ended]);
  await page.getByRole("link", { name: /20 December 2026/ }).click();
  await page.getByRole("button", { name: /1:30 PM/ }).click();
  const start = page.getByLabel("Start time", { exact: true });
  await expect(start).toHaveValue(/^1:30\sPM$/);

  await start.click();
  const panel = page.getByRole("dialog");
  await panel.getByRole("button", { name: "12", exact: true }).click();
  await panel.getByRole("button", { name: "45", exact: true }).click();
  await expectNoSidewaysScroll(page);
  await panel.getByRole("button", { name: "Use this time" }).click();
  await expect(start).toHaveValue(/^12:45\sPM$/);
  await expect(start).toBeFocused();

  await page.getByLabel("Start date", { exact: true }).click();
  await panel.getByRole("button", { name: "19 December 2026" }).click();
  await expect(page.getByLabel("Start date", { exact: true })).toHaveValue("19 Dec 2026");
  await expect(page.getByRole("button", { name: /19 December 2026, 12:45 PM/ })).toBeVisible();
});
