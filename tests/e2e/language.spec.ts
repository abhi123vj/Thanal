import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";
import { expectNoSidewaysScroll, test } from "./helpers";

test("a visitor can switch to Malayalam, and it is remembered", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("button", { name: "Language: English" }).click();
  await expect(page.getByRole("menuitemradio", { name: "English" })).toBeChecked();
  await page.getByRole("menuitemradio", { name: "മലയാളം" }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);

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

  // By keyboard this time: the menu opens on the current choice.
  const language = page.getByRole("button", { name: "ഭാഷ: മലയാളം" });
  await language.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitemradio", { name: "English" }).press("Enter");
  await expect(language.or(page.getByRole("button", { name: "Language: English" }))).toBeFocused();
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
