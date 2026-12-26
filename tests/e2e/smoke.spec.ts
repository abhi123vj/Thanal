import { expect } from "@playwright/test";
import { signInWithGoogleAsNewUser, test } from "./helpers";

// The warm paper of every page (D-56).
const background = { light: "rgb(244, 239, 230)", dark: "rgb(26, 26, 22)" };

test("the page renders at 320 px in the theme in use", async ({
  page,
  colorScheme,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    background[colorScheme === "dark" ? "dark" : "light"],
  );
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(320);
  expect(errors).toEqual([]);
});

test("a new visitor gets the light theme, even on a dark device", async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: "dark", storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  // Without the app's scripts, only the inline one can have set it.
  await page.route("**/_next/static/**/*.js*", (route) => route.abort());
  await page.goto("/");
  expect(await page.evaluate(() => localStorage.getItem("thanal-theme"))).toBeNull();
  await expect(page.locator("body")).toHaveCSS("background-color", background.light);
  await context.close();
});

test("the health endpoint answers", async ({ request }) => {
  const response = await request.get("/api/health/live");
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});

test("a signed-out visitor is sent to the login page", async ({ page }) => {
  await page.goto("/home");
  await expect(page).toHaveURL(/\/login$/);
});

test("sign in with Google, agree, and stay signed in", async ({ page }) => {
  await signInWithGoogleAsNewUser(page);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Agree and continue" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.reload();
  await expect(page).toHaveURL(/\/home$/);
});
