import { expect, type Page } from "@playwright/test";
import { expectNoSidewaysScroll, seed, startAsNewUser, test } from "./helpers";

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const sheet = (page: Page) => page.getByRole("dialog", { name: /Log medication|Edit dose/ });
const saveButton = (page: Page) => page.getByRole("button", { name: "Save", exact: true });
/** For 400 ms, a second tap in the same place is ignored. No hand is faster. */
const pause = (page: Page) => page.waitForTimeout(450);
async function save(page: Page) {
  await saveButton(page).click();
  await pause(page);
}

const medication = (name: string, more: object = {}) => ({
  id: crypto.randomUUID() as string,
  name,
  category: "acute",
  usualDose: null as string | null,
  archived: false,
  ...more,
});
const episode = (more: object = {}) => ({
  id: crypto.randomUUID() as string,
  type: "migraine",
  status: "ongoing",
  startAt: new Date(Date.now() - 3_600_000),
  startPrecision: "exact",
  startDate: new Date(Date.now() - 3_600_000).toLocaleDateString("en-CA"),
  endAt: null,
  endPrecision: null,
  endDate: null,
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  painPeak: null,
  symptomIds: [] as string[],
  impact: null,
  notes: null,
  detailsDismissed: true,
  ...more,
});

async function showDoses(page: Page) {
  await page.getByRole("link", { name: "History" }).click();
  await page.getByRole("tab", { name: "Medication" }).click();
}
/** The app is open already, so this keeps what is on the device. */
async function openMedications(page: Page) {
  await page.goto("/settings/medications");
  await expect(page.getByRole("heading", { name: "Medications" })).toBeVisible();
}

test("a listed medication takes three taps from Home, most recent first", async ({ page }) => {
  const user = await startAsNewUser(page);
  const older = medication("Aaa example", { usualDose: "2 drops" });
  const recent = medication("Zzz example", { usualDose: "1 tablet" });
  await seed(user, "medications", [older, recent]);
  await seed(user, "medicationLogs", [
    {
      medicationId: recent.id,
      medicationName: recent.name,
      category: "acute",
      dose: null,
      takenAt: new Date("2026-06-01T08:00:00Z"),
      takenPrecision: "exact",
      takenDate: "2026-06-01",
      timeZone: "UTC",
      episodeId: null,
      effect: null,
      notes: null,
    },
  ]);
  // The order is fixed on opening, so reopen until the seeded records are here.
  await expect(async () => {
    await page.keyboard.press("Escape");
    await button(page, "Log medication").click({ timeout: 1000 });
    await expect(
      sheet(page).getByRole("group", { name: "Medication" }).getByRole("button"),
    ).toHaveText([/^Zzz example/, /^Aaa example/, "New medication"], { timeout: 1000 });
  }).toPass();
  await page.keyboard.press("Escape");
  await expect(button(page, "Log medication")).toBeFocused();

  let taps = 0;
  const tap = async (name: string) => {
    taps += 1;
    await page.getByRole("button", { name, exact: true }).click();
  };
  await tap("Log medication");
  await tap("Zzz example");
  await tap("Save");
  expect(taps).toBe(3);
  await expect(sheet(page)).toBeHidden();
  await expect(page.getByText(/Zzz example logged, .+\./)).toBeVisible();
  await showDoses(page);
  await expect(button(page, /Zzz example.*1 tablet/)).toHaveCount(1);
});

test("several doses in one episode, then edit and delete one", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "medications", [medication("First example"), medication("Second example")]);
  // The sheet lists what is there when it opens, so wait for the seeded ones.
  await expect(async () => {
    await page.keyboard.press("Escape");
    await button(page, "Log medication").click({ timeout: 1000 });
    await expect(button(page, "Second example")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toBeHidden();
  await button(page, /^Start migraine/).click();
  await pause(page);
  // Quick logging offers the recent medications, and the full form for others.
  await page.getByRole("tab", { name: /^Medication/ }).click();
  const timeline = page.getByRole("region", { name: "So far" });
  for (const name of ["First example", "Second example"]) {
    await button(page, "Another medication, or another time").click();
    await expect(button(page, "Remove episode link")).toBeVisible();
    await button(page, name).last().click();
    await saveButton(page).dblclick();
    await expect(sheet(page)).toBeHidden();
    await pause(page);
    // Only the dose form closed.
    await expect(button(page, "It's over")).toBeVisible();
  }
  await expect(timeline.getByText(/^(First|Second) example$/)).toHaveCount(2);
  await expect(page.getByRole("tab", { name: /^Medication ?2$/ })).toBeVisible();

  const first = timeline.getByRole("listitem").filter({ hasText: "First example" });
  await first.getByRole("button", { name: /^Edit the dose at/ }).click();
  await sheet(page).getByRole("button", { name: "A little" }).click();
  await sheet(page).getByLabel("Notes").fill("With water");
  await sheet(page).getByLabel("Dose").fill("Half");
  await save(page);
  await expect(first).toContainText("First example, Half");
  await first.getByRole("button", { name: /^Edit the dose at/ }).click();
  await expect(sheet(page).getByLabel("Notes")).toHaveValue("With water");
  await expectNoSidewaysScroll(page);

  await button(page, "Delete dose").click();
  await expect(page.getByRole("alertdialog", { name: /Delete this dose of First example/ })).toBeVisible();
  // Escape leaves only the question. It listens for Escape once focus has
  // moved into it, a moment after it appears.
  await expect(page.getByRole("alertdialog").getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alertdialog")).toBeHidden();
  await expect(sheet(page)).toBeVisible();
  await button(page, "Delete dose").click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(first).toHaveCount(0);
  await expect(timeline.getByText("Second example")).toBeVisible();
});

test("log another dose from History", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "medications", [medication("Example")]);
  await showDoses(page);
  await expect(async () => {
    await page.keyboard.press("Escape");
    await button(page, "Log medication").click({ timeout: 1000 });
    await expect(button(page, "Example")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await button(page, "Example").click();
  await save(page);
  await expect(page.getByText("1 dose", { exact: true })).toBeVisible();
  // Still offered once there is a dose.
  await button(page, "Log medication").click();
  await button(page, "Example").last().click();
  await save(page);
  await expect(page.getByText("2 doses", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Manage your list" })).toBeVisible();
});

test("the link offered on Home can be removed", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "medications", [medication("Example")]);
  await seed(user, "episodes", [episode()]);
  await expect(button(page, "It's over")).toBeVisible();
  await button(page, "Log medication").click();
  await button(page, "Example").click();
  await button(page, "Remove episode link").click();
  await save(page);
  await showDoses(page);
  await button(page, /^Example/).click();
  await expect(sheet(page).getByText("Not linked to an episode")).toBeVisible();
});

test("a new medication typed in the sheet joins the list", async ({ page }) => {
  await startAsNewUser(page);
  await openMedications(page);
  await expect(page.getByText("No medications added yet.")).toBeVisible();
  await button(page, "Log a dose").click();
  await sheet(page).getByLabel("Name").fill("Typed example");
  await sheet(page).getByLabel("Dose").fill("5 ml");
  await button(page, "Another time").click();
  await sheet(page).getByLabel("Date").fill("2026-02-03");
  await sheet(page).getByLabel("Time", { exact: true }).fill("");
  await expectNoSidewaysScroll(page);
  await save(page);
  await expect(page.getByText("Typed example logged, 3 February 2026.")).toBeVisible();
  await expect(button(page, /^Typed example.*For attacks · 5 ml/)).toBeVisible();
});

test("renaming and archiving leave past doses alone", async ({ page }) => {
  await startAsNewUser(page);
  await openMedications(page);
  await button(page, "Add medication").click();
  await page.getByLabel("Name").fill("Before");
  await page.getByLabel("Usual dose").fill("1 tablet");
  await save(page);
  await button(page, "Log a dose").click();
  await button(page, "Before").click();
  await save(page);

  await button(page, /^Before/).click();
  await page.getByLabel("Name").fill("After");
  await save(page);
  await expect(button(page, /^After/)).toBeFocused();
  await button(page, "Add medication").click();
  await page.getByLabel("Name").fill("after");
  await expect(page.getByText("This name is already in your list. You can still save it.")).toBeVisible();
  await button(page, "Preventive").click();
  await save(page);
  await expect(button(page, /^after.*Preventive/)).toBeVisible();

  await button(page, /^After/).click();
  await button(page, "Archive").click();
  await expect(page.getByRole("heading", { name: "Archived" })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await button(page, "Log a dose").click();
  await expect(page.getByRole("button", { name: "after", exact: true })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "After", exact: true })).toHaveCount(0);
  await page.keyboard.press("Escape");

  await showDoses(page);
  await expect(button(page, /^Before/)).toBeVisible();
  // Answered on the row, without opening it.
  await page.getByRole("group", { name: /Did it help/ }).getByRole("button", { name: "Yes" }).click();
  await expect(button(page, /^Before.*Did it help\? Yes/)).toBeFocused();

  await openMedications(page);
  await button(page, /^After/).click();
  await button(page, "Restore").click();
  await expect(page.getByRole("heading", { name: "Archived" })).toBeHidden();
});
