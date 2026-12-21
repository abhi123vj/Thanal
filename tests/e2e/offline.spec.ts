import { expect } from "@playwright/test";
import { startAsNewUser, test } from "./helpers";

/** F-13. An app that was opened once opens again, and logs, without a connection. */
test("opens from cold in airplane mode and logs an attack", async ({ page, context }) => {
  await startAsNewUser(page);
  // The worker takes over this page, and keeps Home and its files.
  await page.waitForFunction(() => navigator.serviceWorker?.controller !== null, null, {
    timeout: 15_000,
  });
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const pages = await caches.open("thanal-pages-2");
          return Boolean((await pages.match("/home")) && (await pages.match("/track")));
        }),
      { timeout: 15_000 },
    )
    .toBe(true);

  await context.setOffline(true);
  await page.goto("/home");
  await expect(page.locator("[data-sync]")).toHaveText("Waiting for connection");
  await page.getByRole("button", { name: "Start migraine" }).click();
  // The workspace opens from the kept copy, and a tap there is saved too.
  await expect(page.getByText(/^Tracking started/)).toBeVisible();
  await page.waitForTimeout(450);
  await page.getByRole("button", { name: "6, moderate", exact: true }).click();
  await expect(page.getByText(/^Noted at/)).toBeVisible();
  await page.getByRole("link", { name: "Home" }).first().click();
  await expect(page.getByText("Ongoing").first()).toBeVisible();

  // A page never opened offline still leads somewhere useful.
  await page.goto("/settings/triggers");
  await expect(page).toHaveURL(/\/home$/);

  await context.setOffline(false);
  await page.reload();
  await expect(page.getByText("Ongoing").first()).toBeVisible();
});

test("an online visit always gets the current version", async ({ page }) => {
  await startAsNewUser(page);
  await page.waitForFunction(() => navigator.serviceWorker?.controller !== null);
  // Pages come from the network first: a changed page is never hidden behind a kept one.
  const fromNetwork = await page.evaluate(async () => {
    const response = await fetch("/home", { headers: { Accept: "text/html" } });
    return response.headers.get("content-security-policy");
  });
  const fresh = await page.evaluate(async () => {
    const response = await fetch("/home", { headers: { Accept: "text/html" } });
    return response.headers.get("content-security-policy");
  });
  // Each response carries a new nonce, so the second is not a kept copy.
  expect(fresh).not.toEqual(fromNetwork);
});
