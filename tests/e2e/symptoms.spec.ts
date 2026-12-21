import { expect } from "@playwright/test";
import { expectNoSidewaysScroll, seed, startAsNewUser, test } from "./helpers";

const episode = (id: string, symptomIds: string[]) => ({
  id,
  type: "migraine",
  status: "ended",
  startAt: new Date("2026-11-02T12:00:00Z"),
  startPrecision: "dateOnly",
  startDate: "2026-11-02",
  endAt: null,
  endPrecision: null,
  endDate: null,
  timeZone: "UTC",
  painPeak: null,
  symptomIds,
  impact: null,
  notes: null,
  detailsDismissed: false,
});

test("add, use, rename, archive and restore a symptom", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", [episode("old", []), episode("blank", [])]);
  const symptoms = page.getByRole("region", { name: "Symptoms", exact: true });
  const openPicker = async (id: string) => {
    await page.goto(`/episodes/${id}`);
    await symptoms.getByRole("button", { expanded: false }).first().click();
  };

  await page.goto("/settings/symptoms");
  const field = page.getByLabel("New symptom", { exact: true });
  const add = page.getByRole("button", { name: "Add symptom", exact: true });
  await add.click();
  await expect(page.getByText("Enter a name.")).toBeVisible();
  await field.fill("nausea");
  await add.click();
  await expect(page.getByText("already in your list")).toBeVisible();
  await field.fill("Ringing ears");
  await add.click();
  await expect(page.getByText("Ringing ears is added.")).toBeVisible();
  await expect(field).toHaveValue("");

  await openPicker("old");
  await page.getByRole("button", { name: "Ringing ears", exact: true }).click();
  await expect(symptoms.getByRole("heading")).toContainText("Ringing ears");

  await page.goto("/settings/symptoms");
  await page.getByRole("button", { name: "Rename Ringing ears", exact: true }).click();
  await expect(page.getByText("Past records will show the new name too.")).toBeVisible();
  await page.getByLabel("New name for Ringing ears", { exact: true }).fill("Ear noise");
  await expectNoSidewaysScroll(page);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Archive Ear noise", exact: true }).click();
  await expect(page.getByRole("button", { name: "Restore Ear noise", exact: true })).toBeVisible();

  await openPicker("blank");
  await expect(page.getByRole("button", { name: "Nausea", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ear noise", exact: true })).toHaveCount(0);
  await page.goto("/episodes/old");
  await expect(symptoms).toContainText("Ear noise");

  await page.goto("/settings/symptoms");
  await field.fill("EAR NOISE");
  await add.click();
  await expect(page.getByText("Ear noise is archived.")).toBeVisible();
  await page.getByRole("button", { name: "Restore it", exact: true }).click();
  await expect(page.getByRole("button", { name: "Archive Ear noise", exact: true })).toBeVisible();
});

test("hide a built-in symptom and show it again", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", [episode("old", ["vomiting"]), episode("blank", [])]);
  await page.goto("/settings/symptoms");
  await page.getByLabel("Vomiting", { exact: true }).click();
  await expect(page.getByLabel("Vomiting", { exact: true })).not.toBeChecked();
  await expect(page.getByText("Vomiting is hidden.")).toBeVisible();
  await expectNoSidewaysScroll(page);

  const symptoms = page.getByRole("region", { name: "Symptoms", exact: true });
  await page.goto("/episodes/blank");
  await symptoms.getByRole("button", { expanded: false }).first().click();
  await expect(page.getByRole("button", { name: "Nausea", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Vomiting", exact: true })).toHaveCount(0);
  await page.goto("/episodes/old");
  await expect(symptoms).toContainText("Vomiting");
  await symptoms.getByRole("button", { expanded: false }).first().click();
  await page.getByRole("button", { name: "Vomiting", exact: true }).click();
  await expect(symptoms.getByRole("heading")).toContainText("Not recorded");

  await page.goto("/settings/symptoms");
  await page.getByLabel("New symptom", { exact: true }).fill("vomiting");
  await page.getByRole("button", { name: "Add symptom", exact: true }).click();
  await page.getByRole("button", { name: "Show it again", exact: true }).click();
  await expect(page.getByLabel("Vomiting", { exact: true })).toBeChecked();
});
