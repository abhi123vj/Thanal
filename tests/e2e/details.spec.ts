import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { expectNoSidewaysScroll, startAsNewUser, test } from "./helpers";

test.use({ timezoneId: "Asia/Kolkata" });

const section = (page: Page, title: string) => page.getByRole("region", { name: title, exact: true });
const open = (page: Page, title: string) =>
  section(page, title).getByRole("button", { expanded: false }).first().click();

/** Starts an episode with one tap and opens its details, as someone would afterwards. */
async function startAndOpen(page: Page) {
  await page.getByRole("button", { name: "Start migraine" }).click();
  // The quick update has no triggers or aura (D-45, D-60): those are details.
  const quick = page.getByRole("region", { name: "Quick update" });
  await expect(quick.getByText(/trigger|aura/i)).toHaveCount(0);
  await page.getByRole("link", { name: /^Add more details/ }).click();
  await expect(page).toHaveURL(/\/episodes\/[0-9a-f-]{36}$/);
}

test("record location on the map by keyboard, and the other v1.1 details", async ({ page }) => {
  await startAsNewUser(page);
  await startAndOpen(page);
  for (const title of ["Pain location", "What the pain was like", "Signs before it began", "Aura", "Possible triggers", "Other relief"]) {
    await expect(section(page, title)).toContainText("Not recorded");
  }

  await open(page, "Pain location");
  const forehead = page.getByRole("button", { name: "Forehead", exact: true });
  await forehead.focus();
  await page.keyboard.press("Enter");
  await expect(forehead).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Left temple", exact: true }).press("Space");
  await expect(page.getByText("Chosen: Forehead, Left temple")).toBeVisible();
  await expectNoSidewaysScroll(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  // The list stores the same places.
  await page.getByRole("button", { name: "Show as a list" }).click();
  await expect(
    page.getByRole("group", { name: "Pain location" }).getByRole("button", { name: "Forehead" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(section(page, "Pain location")).toContainText("Forehead, Left temple");

  await open(page, "What the pain was like");
  await page.getByRole("button", { name: "Throbbing or pulsing", exact: true }).click();

  await open(page, "Signs before it began");
  const signs = section(page, "Signs before it began");
  await signs.getByRole("button", { name: "Yes", exact: true }).click();
  await signs.getByRole("button", { name: "Yawning a lot" }).click();
  await signs.getByRole("button", { name: "1 to 6 hours before" }).click();
  await expectNoSidewaysScroll(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await signs.getByRole("button", { expanded: true }).first().click();

  await open(page, "Aura");
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await page.getByRole("button", { name: /^Visual/ }).click();
  await expect(section(page, "Aura")).toContainText("Yes: Visual");
  // No aura means no kind of aura.
  await page.getByRole("button", { name: "No", exact: true }).click();
  await expect(section(page, "Aura").getByRole("button").first()).toHaveText(/^Aura\s*No$/);

  await open(page, "Possible triggers");
  await expect(section(page, "Possible triggers")).toContainText("not what caused it");
  await page.getByRole("button", { name: "Stress", exact: true }).click();

  await open(page, "Other relief");
  await page.getByRole("button", { name: "Dark room", exact: true }).click();
  await page
    .getByRole("group", { name: "Did Dark room help?" })
    .getByRole("button", { name: "A little" })
    .click();
  await expect(section(page, "Other relief")).toContainText("Dark room, helped: a little");

  // Everything is kept after a reload.
  await page.reload();
  await expect(section(page, "Pain location")).toContainText("Forehead, Left temple");
  await expect(section(page, "What the pain was like")).toContainText("Throbbing");
  await expect(signs).toContainText("Yes: Yawning a lot. First sign: 1 to 6 hours before");
  await expect(section(page, "Possible triggers")).toContainText("Stress");
  await expect(section(page, "Other relief")).toContainText("Dark room, helped: a little");

  // Insights call them possible triggers, recorded alongside.
  await page.goto("/insights");
  await expect(section(page, "Signs before it began")).toContainText("Yawning a lot");
  const triggers = page.getByRole("region", { name: "Possible triggers" });
  await expect(triggers).toContainText("not what caused an attack");
  await expect(triggers).toContainText(/Stress\s*1 of 1/);
});

test("the head map: tap an area, turn it round, both sides, and take one back", async ({ page }) => {
  await startAsNewUser(page);
  await startAndOpen(page);
  await open(page, "Pain location");
  const pressed = (name: string) => page.getByRole("button", { name, exact: true, pressed: true });
  // Anywhere in the area counts, not only its button.
  await page.locator('[data-area="face"]').first().click({ position: { x: 45, y: 40 } });
  await expect(pressed("Face or jaw")).toBeVisible();

  const back = page.getByRole("tab", { name: "Back" });
  await expect(page.getByRole("button", { name: "Neck", exact: true })).toBeHidden();
  await page.getByRole("button", { name: "Both sides", exact: true }).click();
  await expect(back).toHaveAttribute("aria-selected", "true");
  await expect(back).toHaveAccessibleName(/2 chosen/);
  await expect(pressed("Left side of the head")).toBeVisible();
  await expect(pressed("Right side of the head")).toBeVisible();
  // The person's left is on our left from behind.
  const x = async (name: string) => (await pressed(name).boundingBox())!.x;
  expect(await x("Left side of the head")).toBeLessThan(await x("Right side of the head"));
  await page.getByRole("button", { name: "Neck", exact: true }).click();
  await expectNoSidewaysScroll(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.getByRole("button", { name: "Remove Right side of the head" }).click();
  await expect(page.getByRole("button", { name: "Both sides", exact: true, pressed: false })).toBeVisible();
  await page.reload();
  await expect(section(page, "Pain location")).toContainText(
    "Face or jaw, Left side of the head, Neck",
  );
});

test("the head map from quick logging, offline", async ({ page, context }) => {
  await startAsNewUser(page);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Start migraine" }).click();
  // At a person's pace. A tap near the start button within 400 ms is taken for
  // the second half of a double tap and ignored (second-tap.ts).
  await page.waitForTimeout(400);
  await page.getByRole("tab", { name: /^Where/ }).click();
  const quick = page.getByRole("region", { name: "Quick update" });
  for (const name of ["Around the left eye", "Forehead"]) {
    await quick.getByRole("button", { name, exact: true }).click();
  }
  await expectNoSidewaysScroll(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await expect(page.getByRole("tab", { name: /^Where ?2$/ })).toBeVisible();
  await expect(page.getByRole("region", { name: "So far" })).toContainText("Around the left eye, Forehead");
  await context.setOffline(false);
  await page.getByRole("link", { name: /^Add more details/ }).click();
  await expect(section(page, "Pain location")).toContainText("Around the left eye, Forehead");
});

test("relaxation is offered as relief", async ({ page }) => {
  await startAsNewUser(page);
  await startAndOpen(page);
  await open(page, "Other relief");
  await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: "Relaxation", exact: true }).click();
  await page
    .getByRole("group", { name: "Did Relaxation help?" })
    .getByRole("button", { name: "Yes" })
    .click();
  await expect(section(page, "Other relief")).toContainText("Relaxation, helped: yes");
});

test("add an own trigger and use it", async ({ page }) => {
  await startAsNewUser(page);
  await page.goto("/settings/triggers");
  await page.getByLabel("New possible trigger", { exact: true }).fill("Long drive");
  await page.getByRole("button", { name: "Add possible trigger", exact: true }).click();
  await expect(page.getByText("Long drive is added.")).toBeVisible();
  await page.getByLabel("New possible trigger", { exact: true }).fill("stress");
  await page.getByRole("button", { name: "Add possible trigger", exact: true }).click();
  await expect(page.getByText("already in your list")).toBeVisible();

  await page.goto("/home");
  await startAndOpen(page);
  await open(page, "Possible triggers");
  await page.getByRole("button", { name: "Long drive", exact: true }).click();
  await expect(section(page, "Possible triggers")).toContainText("Long drive");
});

test("record side effects and when a preventive medication was taken", async ({ page }) => {
  await startAsNewUser(page);
  await page.goto("/settings/medications");
  await page.getByRole("button", { name: "Add medication", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Name", { exact: true }).fill("Example preventive");
  await sheet.getByRole("button", { name: "Preventive", exact: true }).click();
  await sheet.getByLabel("Started on").fill("2026-10-01");
  await sheet.getByLabel("Stopped on").fill("2026-09-01");
  await sheet.getByRole("button", { name: "Save", exact: true }).click();
  await expect(sheet.getByText("It stopped before it started.")).toBeVisible();
  await sheet.getByLabel("Stopped on").fill("");
  await sheet.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Since 1 October 2026")).toBeVisible();

  await page.getByRole("button", { name: "Log a dose", exact: true }).click();
  const dose = page.getByRole("dialog");
  await dose.getByRole("button", { name: "Example preventive" }).click();
  await dose.getByRole("button", { name: "Add whether it helped, side effects or notes" }).click();
  await dose.getByLabel("Side effects").fill("Drowsy");
  await dose.getByRole("button", { name: "Save", exact: true }).click();
  await page.goto("/history");
  await page
    .getByRole("button", { name: "Medication", exact: true })
    .or(page.getByRole("tab", { name: "Medication" }))
    .click();
  await expect(page.getByText("Side effects: Drowsy")).toBeVisible();
});
