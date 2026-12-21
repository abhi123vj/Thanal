import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { expectNoSidewaysScroll, startAsNewUser, test } from "./helpers";

// 19:30 in Kochi.
test.use({ timezoneId: "Asia/Kolkata", locale: "en-IN" });

const KOCHI = { latitude: 9.931234, longitude: 76.267345 };
const forecast = { temperature: 27.4, feelsLike: 30, code: 2, isDay: false, place: "Kochi" };

/** The browser's weather calls, answered here, so the test needs no provider (D-62). */
async function stubWeather(page: Page) {
  const asked: URL[] = [];
  await page.route("**/api/weather**", async (route) => {
    const url = new URL(route.request().url());
    asked.push(url);
    await route.fulfill({
      json: url.pathname.endsWith("/places")
        ? { places: [{ name: "Thrissur", region: "Kerala, India", latitude: 10.52, longitude: 76.21 }] }
        : { ...forecast, place: url.searchParams.get("named") ? "Kochi" : null },
    });
  });
  return asked;
}

async function screenshot(page: Page, name: string) {
  const dir = process.env.E2E_SCREENSHOTS;
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
}

test("Home greets by the name set in Settings, and asks for the weather once", async ({ page, context }) => {
  await page.clock.setFixedTime("2026-12-22T14:00:00Z");
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(KOCHI);
  const asked = await stubWeather(page);
  await startAsNewUser(page);
  await expect(page.getByRole("heading", { level: 1, name: "Good evening" })).toBeVisible();
  await expect(page.getByText("Tuesday, 22 December")).toBeVisible();
  // Home asks for the location by itself; the browser here has allowed it.
  await expect(
    page.getByRole("button", { name: "Weather: 27° Partly cloudy, Kochi. Change place" }),
  ).toBeVisible();
  expect(asked.at(-1)?.search).toBe("?lat=9.93&lon=76.27&lang=en&named=1");

  await page.getByRole("button", { name: "Your profile" }).click();
  await page.getByRole("menuitem", { name: "Profile and account" }).click();
  await expect(page).toHaveURL(/\/settings\?section=profile$/);
  await page.getByLabel("Your name").fill("Asha Menon");
  await page.getByRole("button", { name: "Save" }).first().click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();

  await page.getByRole("link", { name: "Home" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Good evening, Asha" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Weather: .*Kochi/ })).toBeVisible();
  await expectNoSidewaysScroll(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expectNoSidewaysScroll(page);
  await screenshot(page, "home-desktop");
  await page.setViewportSize({ width: 390, height: 800 });

  // Kept on this device: a reload shows it without asking again.
  await page.reload();
  await expect(page.getByRole("button", { name: /^Weather: .*Kochi/ })).toBeVisible();

  await page.getByRole("button", { name: "Your profile: Asha Menon" }).click();
  await expect(page.getByRole("menu")).toContainText("Asha Menon");
  await screenshot(page, "home-menu");
  await page.keyboard.press("Escape");

  await page.setViewportSize({ width: 360, height: 760 });
  await expectNoSidewaysScroll(page);
  await screenshot(page, "home-phone");
});

test("a refused location offers a town instead", async ({ page }) => {
  await page.clock.setFixedTime("2026-12-22T17:00:00Z");
  await page.setViewportSize({ width: 390, height: 800 });
  const asked = await stubWeather(page);
  await startAsNewUser(page);
  await expect(page.getByRole("heading", { level: 1, name: "Good night" })).toBeVisible();
  // No permission granted: Home's own question is refused, and it stays quiet.
  await expect(page.getByRole("button", { name: "Show local weather" })).toBeVisible();
  expect(asked).toEqual([]);
  await page.getByRole("button", { name: "Show local weather" }).click();
  const sheet = page.getByRole("dialog", { name: "Weather location" });
  await expect(sheet.getByRole("alert")).toContainText("not allowed to use your location");
  await sheet.getByLabel("Town or city").fill("Thris");
  await screenshot(page, "place-sheet");
  await sheet.getByRole("button", { name: "Thrissur, Kerala, India" }).click();
  await expect(page.getByRole("button", { name: "Weather: 27° Partly cloudy, Thrissur. Change place" })).toBeVisible();
  expect(asked.at(-1)?.search).toBe("?lat=10.52&lon=76.21&lang=en");
  await screenshot(page, "home-phone-town");
});
