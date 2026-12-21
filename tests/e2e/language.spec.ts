import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";
import { expectNoSidewaysScroll, test } from "./helpers";

test("a visitor can switch to Malayalam, and it is remembered", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("combobox", { name: "Language" }).first().selectOption("ml");

  await expect(page.locator("html")).toHaveAttribute("lang", "ml");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("ഒറ്റ tap മതി");
  await expect(page).toHaveTitle(/തണൽ/);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await expectNoSidewaysScroll(page);

  // Sent by the server in Malayalam from now on, also on other pages.
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("ഒറ്റ tap മതി");
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "തണലിൽ sign in ചെയ്യുക" })).toBeVisible();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("നിങ്ങളുടെ password നൽകുക.")).toBeVisible();
  await expectNoSidewaysScroll(page);

  await page.getByRole("combobox", { name: "ഭാഷ" }).selectOption("en");
  await expect(page.getByRole("heading", { name: "Sign in to Thanal" })).toBeVisible();
});

test("the browser's language is used until one is chosen", async ({ browser }) => {
  const context = await browser.newContext({ locale: "ml-IN" });
  const page = await context.newPage();
  await page.goto("/login");
  await expect(page.locator("html")).toHaveAttribute("lang", "ml");
  await expect(page.getByRole("heading", { name: "തണലിൽ sign in ചെയ്യുക" })).toBeVisible();
  await context.close();
});
