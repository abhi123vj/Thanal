import { expect } from "@playwright/test";
import { expectNoSidewaysScroll, seed, startAsNewUser, test } from "./helpers";

const ZONE = "Asia/Kolkata";
test.use({ timezoneId: ZONE });
const today = () => new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

test("the check-in is off until turned on, then takes a few taps", async ({ page }) => {
  await startAsNewUser(page);
  await expect(page.getByRole("heading", { name: "Daily check-in" })).toHaveCount(0);

  await page.goto("/settings/check-in");
  await page.getByLabel("Show the daily check-in on Home").check();
  await expect(page.getByText("The daily check-in is on.")).toBeVisible();
  await page.getByLabel("Drinking", { exact: true }).uncheck();
  await page.getByLabel("New question", { exact: true }).fill("Screen time");
  await page.getByRole("button", { name: "Add question", exact: true }).click();
  await expect(page.getByText("Screen time is added.")).toBeVisible();

  await page.getByRole("link", { name: "Home" }).click();
  const started = Date.now();
  await page.getByRole("button", { name: "Check in for today" }).click();
  const sheet = page.getByRole("dialog", { name: "Today's check-in" });
  await expect(sheet.getByText("How much have you drunk?")).toHaveCount(0);
  const answer = (question: string, choice: string) =>
    sheet.getByRole("group", { name: question }).getByRole("button", { name: choice, exact: true });
  await answer("Did you have a headache?", "No").click();
  await answer("Did you have a migraine?", "No").click();
  await answer("How do you feel overall?", "Good").click();
  await answer("How did you sleep?", "Okay").click();
  await answer("How stressed are you?", "A little").click();
  await answer("Screen time", "5, high").click();
  await expectNoSidewaysScroll(page);
  await sheet.getByRole("button", { name: "Done", exact: true }).click();
  // CHK: completed in under 20 seconds, here by a script.
  expect(Date.now() - started).toBeLessThan(20_000);

  const card = page.getByRole("region", { name: "Daily check-in" });
  await expect(card).toContainText("Headache: no");
  await expect(card).toContainText("Screen time: 5, high");

  // One a day: opening it again edits the same one.
  await page.getByRole("button", { name: "Change today's check-in" }).click();
  await answer("How do you feel overall?", "Good").click();
  await sheet.getByRole("button", { name: "Done", exact: true }).click();
  await expect(card).not.toContainText("Wellbeing");

  await page.goto("/insights");
  const insights = page.getByRole("region", { name: "Daily check-ins" });
  await expect(insights).toContainText(/Days checked in\s*1/);
  await expect(insights).toContainText(/Days reported without headache\s*1/);
});

test("a check-in that reports a migraine marks the calendar, and missed days say nothing", async ({ page }) => {
  const user = await startAsNewUser(page);
  const day = today();
  await seed(user, "checkIns", [
    { id: day, date: day, timeZone: ZONE, hadHeadache: true, hadMigraine: true },
  ]);
  await page.goto("/history");
  const cell = page.locator(`[data-date="${day}"]`);
  await expect(cell).toHaveAttribute("aria-label", /migraine.*checked in/);
  await expect(page.getByText(/missed|skipped/i)).toHaveCount(0);
  await page.goto("/home");
  await expect(page.getByText(/missed|skipped/i)).toHaveCount(0);
});
