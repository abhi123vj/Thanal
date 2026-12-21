import { expect, type Page, test } from "@playwright/test";
import { expectNoSidewaysScroll, seed, startAsNewUser } from "./helpers";

const ZONE = "Asia/Kolkata";
test.use({ timezoneId: ZONE });

const dayAgo = (days: number) =>
  new Date(Date.now() + 5.5 * 3_600_000 - days * 86_400_000).toISOString().slice(0, 10);
const at = (date: string, time: string) => new Date(`${date}T${time}:00+05:30`);

const episode = (changes: Record<string, string | number | boolean | null | Date | string[]>) => ({
  type: "migraine",
  status: "ended",
  startAt: at(dayAgo(2), "12:00"),
  startPrecision: "dateOnly",
  startDate: dayAgo(2),
  endAt: null,
  endPrecision: null,
  endDate: null,
  timeZone: ZONE,
  painPeak: null,
  symptomIds: [] as string[],
  impact: null,
  notes: null,
  detailsDismissed: false,
  ...changes,
});

const section = (page: Page, title: string) => page.getByRole("region", { name: title, exact: true });
const toggle = (page: Page, title: string) =>
  section(page, title).getByRole("button", { expanded: false }).first().click();

test("add a past episode, edit every field and clear it again", async ({ page }) => {
  await startAsNewUser(page);
  await page.goto("/episodes/new");
  await page.getByLabel("Start date", { exact: true }).fill(dayAgo(3));
  await page.getByLabel("Start time", { exact: true }).fill("22:00");
  await page.getByRole("button", { name: "Approximate", exact: true }).click();
  await page.getByLabel("Ended at a time", { exact: true }).check();
  await page.getByLabel("End time", { exact: true }).fill("02:30");
  await page.getByRole("button", { name: "Add episode", exact: true }).click();
  await expect(page.getByText("choose the next day")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await page.getByLabel("End date", { exact: true }).fill(dayAgo(2));
  await page.getByRole("button", { name: "Add episode", exact: true }).click();
  await expect(page).toHaveURL(/\/episodes\/[0-9a-f-]{36}$/);

  const time = section(page, "Time");
  await expect(time).toContainText("about 22:00");
  await expect(time).toContainText("Lasted about 4 h 30 min");
  for (const title of ["Severity", "Symptoms", "Medication", "Impact", "Notes"]) {
    await expect(section(page, title)).toContainText("Not recorded");
  }

  await toggle(page, "Type");
  await page.getByRole("button", { name: "Headache", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Headache" })).toBeVisible();

  await toggle(page, "Severity");
  await page.getByRole("button", { name: "7, severe", exact: true }).click();
  await expect(section(page, "Severity").getByRole("heading")).toContainText("7, severe");
  await expect(page.getByRole("status").getByText("Saved")).toBeVisible();

  await toggle(page, "Symptoms");
  await page.getByRole("button", { name: "Nausea", exact: true }).click();
  await page.getByRole("button", { name: "Brain fog", exact: true }).click();
  await expect(section(page, "Symptoms").getByRole("heading")).toContainText("Nausea, Brain fog");

  await toggle(page, "Impact");
  await page.getByRole("button", { name: "Stayed in bed", exact: true }).click();
  await toggle(page, "Notes");
  await page.getByRole("textbox", { name: "Notes" }).fill("Quiet room");
  await toggle(page, "Time");
  await page.getByLabel("Ended, not sure when", { exact: true }).check();
  await expect(time.getByRole("heading")).toContainText("Ended, time not known");
  await expectNoSidewaysScroll(page);

  await page.reload();
  await expect(section(page, "Type")).toContainText("Headache");
  await expect(section(page, "Severity")).toContainText("7, severe");
  await expect(section(page, "Symptoms")).toContainText("Nausea, Brain fog");
  await expect(section(page, "Impact")).toContainText("Stayed in bed");
  await expect(section(page, "Notes")).toContainText("Quiet room");
  await expect(time).toContainText("Ended, time not known");

  await toggle(page, "Severity");
  await page.getByRole("button", { name: "7, severe", exact: true }).click();
  await toggle(page, "Symptoms");
  await page.getByRole("button", { name: "Nausea", exact: true }).click();
  await page.getByRole("button", { name: "Brain fog", exact: true }).click();
  await toggle(page, "Impact");
  await page.getByRole("button", { name: "Stayed in bed", exact: true }).click();
  await toggle(page, "Notes");
  await page.getByRole("textbox", { name: "Notes" }).fill("");
  await toggle(page, "Time");
  await page.getByRole("button", { name: "Clear start time", exact: true }).click();
  await page.getByLabel("Still ongoing", { exact: true }).check();
  await expect(time.getByRole("heading")).toContainText("Ongoing");
  await page.reload();
  for (const title of ["Severity", "Symptoms", "Impact", "Notes"]) {
    await expect(section(page, title)).toContainText("Not recorded");
  }
  await expect(time).toContainText("Ongoing");
  await expect(time).not.toContainText("22:00");
});

test("three episodes on one day, two overlapping, stay separate", async ({ page }) => {
  const user = await startAsNewUser(page);
  const day = dayAgo(1);
  const starts = [["08:00", "11:00"], ["10:00", "12:30"], ["20:00", "21:00"]] as const;
  for (const [i, [start, end]] of starts.entries()) {
    await page.goto("/episodes/new");
    await page.getByLabel("Start date", { exact: true }).fill(day);
    await page.getByLabel("Start time", { exact: true }).fill(start);
    await page.getByLabel("Ended at a time", { exact: true }).check();
    await page.getByLabel("End time", { exact: true }).fill(end);
    if (i > 0) await expect(page.getByRole("heading", { name: /Already recorded on/ })).toBeVisible();
    await expect(page.locator('a[href^="/episodes/"]')).toHaveCount(i);
    await page.getByRole("button", { name: "Add episode", exact: true }).click();
    await expect(section(page, "Time")).toContainText(start);
  }
  await page.goto("/episodes/new");
  await page.getByLabel("Start date", { exact: true }).fill(day);
  const rows = page.locator('a[href^="/episodes/"]');
  await expect(rows).toHaveCount(3);
  for (const [start] of starts) await expect(rows.filter({ hasText: start })).toHaveCount(1);
  expect(user.id).toBeTruthy();
});

test("times that are not fully known are shown as they are", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", [
    episode({ id: "date-only", endDate: dayAgo(1), endPrecision: "dateOnly" }),
    episode({ id: "unknown-end" }),
    episode({
      id: "approximate",
      startAt: new Date(`${dayAgo(2)}T10:00:00Z`),
      startPrecision: "approximate",
      timeZone: "UTC",
      status: "ongoing",
    }),
  ]);
  await page.goto("/episodes/date-only");
  const time = section(page, "Time");
  await expect(time).toContainText("Ended");
  await expect(time).not.toContainText(/\d\d:\d\d|Lasted|not known/);
  await page.goto("/episodes/unknown-end");
  await expect(time).toContainText("Ended, time not known");
  await expect(time).not.toContainText(/\d\d:\d\d/);
  await page.goto("/episodes/approximate");
  await expect(time).toContainText("about 10:00");
  await expect(time).toContainText("Time zone: UTC");
  await toggle(page, "Time");
  await expect(page.getByLabel("Start time", { exact: true })).toHaveValue("10:00");
  await expect(time).toContainText("Times are in the time zone of this episode");
});

test("an invalid time is explained and not saved, and a long one is confirmed", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", [
    episode({
      id: "one",
      startAt: at(dayAgo(2), "10:00"),
      startPrecision: "exact",
      endAt: at(dayAgo(2), "12:00"),
      endPrecision: "exact",
      endDate: dayAgo(2),
    }),
  ]);
  await page.goto("/episodes/one");
  await toggle(page, "Time");
  const heading = section(page, "Time").getByRole("heading").first();
  await page.getByLabel("End time", { exact: true }).fill("09:00");
  await page.getByLabel("End time", { exact: true }).blur();
  await expect(page.getByText("The end is before the start.")).toBeVisible();
  await expect(heading).toContainText("12:00");
  await page.getByLabel("End time", { exact: true }).fill("13:00");
  await expect(heading).toContainText("13:00");
  await page.getByLabel("Start date", { exact: true }).fill(dayAgo(9));
  await expect(page.getByText("longer than 72 hours")).toBeVisible();
  await expect(heading).toContainText("Lasted 3 h");
  await expectNoSidewaysScroll(page);
  await page.getByRole("button", { name: "Yes, save it", exact: true }).click();
  await expect(heading).toContainText("Lasted 7 days 3 h");
});

test("notes are kept when leaving at once and when another device writes", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", [episode({ id: "one" })]);
  await page.goto("/episodes/one");
  await toggle(page, "Notes");
  const notes = page.getByRole("textbox", { name: "Notes" });
  await notes.pressSequentially("Left the");
  await seed(user, "episodes", [episode({ id: "one", notes: "Other device", painPeak: 4 })]);
  await expect(section(page, "Severity")).toContainText("4, moderate");
  await expect(notes).toHaveValue("Left the");
  await notes.pressSequentially(" light off");
  await page.getByRole("link", { name: "Home" }).first().click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/episodes/one");
  await expect(section(page, "Notes")).toContainText("Left the light off");
  await expect(section(page, "Severity")).toContainText("4, moderate");

  // The phone hides the page, with no blur and before the pause in typing.
  await toggle(page, "Notes");
  await notes.fill("Written just before the page was hidden");
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.reload();
  await expect(section(page, "Notes")).toContainText("Written just before the page was hidden");
});

test("a note typed just before a reload is kept", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", [episode({ id: "one" })]);
  await page.goto("/episodes/one");
  await toggle(page, "Notes");
  await page.getByRole("textbox", { name: "Notes" }).pressSequentially("Reloaded at once");
  // The browser asks before leaving; the person agrees.
  page.once("dialog", (dialog) => dialog.accept());
  await page.reload();
  await expect(section(page, "Notes")).toContainText("Reloaded at once");
});

test("deleting an episode keeps its doses", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", [episode({ id: "one" }), episode({ id: "two" })]);
  await seed(user, "medicationLogs", [
    {
      id: "dose",
      medicationId: "m",
      medicationName: "Example medication",
      category: "acute",
      dose: "1 tablet",
      takenAt: at(dayAgo(2), "13:00"),
      takenPrecision: "exact",
      takenDate: dayAgo(2),
      timeZone: ZONE,
      episodeId: "one",
      effect: null,
      notes: null,
    },
  ]);
  await page.goto("/episodes/one");
  await expect(section(page, "Medication")).toContainText("Example medication");
  await page.getByRole("button", { name: "Delete episode", exact: true }).click();
  const dialog = page.getByRole("alertdialog", { name: "Delete this episode?" });
  await expect(dialog).toContainText("Medication you logged will be kept.");
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/episodes/one");
  await expect(page.getByRole("heading", { name: "Episode not found" })).toBeVisible();
  await expect.poll(() => doseIn(user.id)).toMatchObject({
    medicationName: { stringValue: "Example medication" },
    episodeId: { nullValue: null },
  });
  await page.getByRole("link", { name: "Go to Home" }).click();
  await expect(page).toHaveURL(/\/home$/);
});

/** Reads the dose directly, so this test does not depend on another screen. */
async function doseIn(userId: string) {
  const port = process.env.FIRESTORE_EMULATOR_PORT ?? 58080;
  const response = await fetch(
    `http://localhost:${port}/v1/projects/demo-thanal/databases/(default)/documents/users/${userId}/medicationLogs/dose`,
    { headers: { Authorization: "Bearer owner" } },
  );
  return ((await response.json()) as { fields?: Record<string, object> }).fields;
}
