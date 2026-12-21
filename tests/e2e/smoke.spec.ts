import { expect, test } from "@playwright/test";

const background = { light: "rgb(246, 247, 244)", dark: "rgb(18, 24, 22)" };

test("the page renders at 320 px in the system theme", async ({
  page,
  colorScheme,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Thanal" })).toBeVisible();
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

test("sign in with Google, stay signed in, sign out", async ({ page }) => {
  await page.goto("/login");
  const opened = page.waitForEvent("popup");
  await page.getByRole("button", { name: "Continue with Google" }).click();

  // The Auth emulator's stand-in for Google's own window.
  const google = await opened;
  await google.getByRole("button", { name: "Add new account" }).click();
  await google.getByRole("button", { name: /auto-generate/i }).click();
  await google.getByRole("button", { name: /sign in with google/i }).click();

  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByText(/^Signed in as .+@/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/^Signed in as .+@/)).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/home");
  await expect(page).toHaveURL(/\/login$/);
});
