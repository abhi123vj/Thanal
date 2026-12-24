import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { expectNoSidewaysScroll, startAsNewUser, test } from "./helpers";

const SECTIONS = ["profile", "preferences", "appearance", "diary", "privacy", "account", "help"];
const section = (page: Page, name: string) => page.getByRole("heading", { level: 2, name });
const violations = async (page: Page) => (await new AxeBuilder({ page }).analyze()).violations;

test("on a phone, a section opens from the list and Back returns to it", async ({ page }) => {
  await startAsNewUser(page);
  await page.getByRole("link", { name: "Settings" }).click();
  const link = page.getByRole("link", { name: "Appearance and comfort" });
  await link.click();
  await expect(page).toHaveURL(/section=appearance$/);
  await expect(section(page, "Appearance and comfort")).toBeFocused();
  await expect(link).toBeHidden();
  await page.goBack();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(link).toBeFocused();

  // The link in the page leads to the same place, also when opened directly.
  await page.goto("/settings?section=help");
  await page.getByRole("main").getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.goto("/settings?section=nonsense");
  await expect(link).toBeVisible();
});

test("every section fits and is accessible, in both languages", async ({ page, context, baseURL }) => {
  test.setTimeout(90_000);
  await startAsNewUser(page);
  for (const language of ["en", "ml"]) {
    await context.addCookies([{ name: "thanal-language", value: language, url: baseURL! }]);
    for (const id of SECTIONS) {
      await page.goto(`/settings?section=${id}`);
      await expect(page.getByRole("heading", { level: 2 })).toBeVisible();
      await expectNoSidewaysScroll(page);
      expect(await violations(page), `${id} ${language}`).toEqual([]);
    }
  }
});

test("text size and movement are kept on this device", async ({ page }) => {
  await startAsNewUser(page);
  await page.goto("/settings?section=appearance");
  await page.getByRole("radio", { name: "Larger" }).check();
  const motion = page.getByRole("switch", { name: "Reduce movement" });
  await expect(motion).not.toBeChecked();
  await motion.click();
  await expect(page.locator("html")).toHaveCSS("font-size", "20px");

  await page.reload();
  await expect(page.locator("html")).toHaveCSS("font-size", "20px");
  await expect(page.getByRole("radio", { name: "Larger" })).toBeChecked();
  await expect(motion).toBeChecked();
  await expect(motion.locator("span").first()).toHaveCSS("transition-duration", "0s");
  for (const path of ["/home", "/history", "/insights", "/reports", "/settings", "/settings/symptoms"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoSidewaysScroll(page);
  }
  await page.goto("/settings?section=appearance");
  await page.getByRole("radio", { name: "Standard" }).check();
  await page.reload();
  await expect(page.locator("html")).toHaveCSS("font-size", "16px");
});

test("a name is saved once the server has it, and a typed one is not lost", async ({ page, context }) => {
  await startAsNewUser(page);
  await page.goto("/settings?section=profile");
  const field = page.getByLabel("Your name");
  await field.fill("Asha");
  const back = page.getByRole("main").getByRole("link", { name: "Settings" });
  await back.click();
  await page.getByRole("link", { name: /^Profile/ }).click();
  await expect(field).toHaveValue("Asha");

  await context.setOffline(true);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Could not save.")).toBeVisible();
  await expect(field).toHaveValue("Asha");
  await context.setOffline(false);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("button", { name: "Edit name" })).toBeFocused();
  await page.reload();
  await expect(page.getByRole("main").getByText("Asha", { exact: true }).last()).toBeVisible();
});

test("a link to change the password is emailed", async ({ page }) => {
  const { email } = await startAsNewUser(page);
  await page.goto("/settings?section=account");
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByText("Sent. It may take")).toBeVisible();
  const auth = `http://localhost:${process.env.AUTH_EMULATOR_PORT ?? 59099}`;
  const response = await fetch(`${auth}/emulator/v1/projects/demo-thanal/oobCodes`);
  const { oobCodes } = (await response.json()) as { oobCodes: { email: string; requestType: string }[] };
  expect(oobCodes.filter((m) => m.email === email).map((m) => m.requestType)).toContain("PASSWORD_RESET");
});

test.describe("on a desktop", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  test("the sections stay beside the one in view", async ({ page }) => {
    await startAsNewUser(page);
    await page.goto("/settings");
    await expect(section(page, "Language and region")).toBeVisible();
    const nav = page.getByRole("navigation", { name: "Settings sections" });
    for (const name of ["Privacy and data", "Your diary"]) {
      await nav.getByRole("link", { name }).click();
      await expect(section(page, name)).toBeVisible();
      await expect(nav.getByRole("link", { name })).toHaveAttribute("aria-current", "page");
      await expectNoSidewaysScroll(page);
      expect(await violations(page)).toEqual([]);
    }
    await page.goBack();
    await expect(section(page, "Language and region")).toBeVisible();
  });
});
