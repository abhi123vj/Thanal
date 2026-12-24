import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { expectNoSidewaysScroll, test } from "./helpers";

const violations = async (page: Page) => (await new AxeBuilder({ page }).analyze()).violations;

test("a visitor can try logging, and skipped answers stay not recorded", async ({ page }) => {
  await page.goto("/");
  const demo = page.getByRole("region", { name: "Try logging an attack" });
  await demo.getByRole("button", { name: "Start migraine" }).click();
  await expect(demo.getByRole("heading", { name: /^Started \d/ })).toBeFocused();
  await demo.getByRole("button", { name: "7, severe" }).click();
  expect(await violations(page)).toEqual([]);
  await expectNoSidewaysScroll(page);
  await demo.getByRole("button", { name: "It's over" }).click();
  await expect(demo.getByText("7, severe")).toBeVisible();
  await expect(demo.getByText("Not recorded", { exact: true })).toBeVisible();
  await expect(demo.getByText("Nothing you tap here is saved or sent.")).toBeVisible();
});

test("the front page can be dimmed while signed out, and stays so", async ({ page, colorScheme }) => {
  await page.goto("/");
  const [first, then, theme] =
    colorScheme === "dark" ? ["Brighten", "Dim", "light"] : ["Dim", "Brighten", "dark"];
  await page.getByRole("button", { name: `${first} this page` }).click();
  await expect(page.getByRole("button", { name: `${then} this page` })).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme!);
  expect(await violations(page)).toEqual([]);
});

test("places on the drawing can be marked, and the example record lists them", async ({ page }) => {
  await page.goto("/");
  const map = page.getByRole("region", { name: "Mark where it hurts" }).first();
  const neck = map.getByRole("button", { name: "Neck" });
  await expect(neck).toHaveAttribute("aria-pressed", "false");
  await neck.click();
  await expect(neck).toHaveAttribute("aria-pressed", "true");
  await expect(map.getByText("Right temple, Around the right eye, Neck")).toBeVisible();
  await expect(map.getByText("Neck pain can be recorded along with the head.")).toBeVisible();
  await map.getByRole("button", { name: "Right temple" }).click();
  await map.getByRole("button", { name: "Around the right eye" }).click();
  await neck.click();
  await expect(map.getByText("Nothing marked yet. Tap the head.")).toBeVisible();
  await expectNoSidewaysScroll(page);
});

test("the example records can be seen as the app shows them", async ({ page }) => {
  await page.goto("/");
  const look = page.getByRole("region", { name: "Looking back, with example records" });
  await expect(look.getByText("2 November, migraine, 1 episode, highest severity 7")).toBeAttached();
  await look.getByRole("tab", { name: "Insights" }).click();
  await expect(look.getByText("out of 10, from 6 of 7 episodes")).toBeVisible();
  await look.getByRole("tab", { name: "History" }).click();
  await expect(look.getByText("Severity not recorded · 5 h")).toBeVisible();
  await look.getByRole("tab", { name: "Report" }).click();
  await expect(look.getByText("from 16 of 18 episodes")).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await expectNoSidewaysScroll(page);
});

test("the calls to action lead to sign-up and sign-in", async ({ page }) => {
  await page.goto("/");
  // The header's "Get started" is left out on a phone this narrow.
  const starts = page.getByRole("link", { name: "Start your diary" });
  await expect(starts).toHaveCount(2);
  for (const link of await starts.all()) await expect(link).toHaveAttribute("href", "/signup");
  await page.getByRole("link", { name: "Sign in" }).first().click();
  await expect(page).toHaveURL(/\/login$/);
});
