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

test("health endpoints answer", async ({ request }) => {
  for (const check of ["live", "ready"]) {
    const response = await request.get(`/api/health/${check}`);
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  }
});
