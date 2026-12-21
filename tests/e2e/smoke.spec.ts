import { expect } from "@playwright/test";
import { signInWithGoogleAsNewUser, test } from "./helpers";

// The front page's warm paper (D-55), not the app's background.
const background = { light: "rgb(244, 239, 230)", dark: "rgb(26, 26, 22)" };

test("the page renders at 320 px in the system theme", async ({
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
