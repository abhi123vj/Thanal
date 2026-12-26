import { readFile } from "node:fs/promises";
import { type Browser, expect, type Page } from "@playwright/test";
import { expectNoSidewaysScroll, profileFieldOnServer, recordsLeft, seed, signInWithGoogleAsNewUser, startAsNewUser, test, type User, userIdOf } from "./helpers";

const AUTH = `http://localhost:${process.env.AUTH_EMULATOR_PORT ?? 59099}`;
const PASSWORD = "correct-horse";
const DARK = "rgb(26, 26, 22)";
const LIGHT = "rgb(244, 239, 230)";

// A new account keeps what its device shows (playwright.config.ts).
const newTheme = (colorScheme: string | null | undefined) => (colorScheme === "dark" ? "system" : "light");
const newEmail = () => `e2e-${crypto.randomUUID()}@example.com`;
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
// The front page, by its main call to action.
const introduction = (page: Page) => page.getByRole("link", { name: "Start your diary" }).first();

async function fillIn(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
}

async function signUp(page: Page): Promise<User> {
  const email = newEmail();
  await page.goto("/signup");
  await fillIn(page, email, PASSWORD);
  await button(page, "Create account").click();
  await expect(page).toHaveURL(/\/welcome$/);
  return { id: await userIdOf(email), email };
}

async function agree(page: Page) {
  await page.getByRole("checkbox").check();
  await button(page, "Agree and continue").click();
  await expect(page).toHaveURL(/\/home$/);
}

async function logIn(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await fillIn(page, email, password);
  await button(page, "Sign in").click();
}

type Mail = { email: string; requestType: string; oobLink: string };
async function mailTo(email: string): Promise<Mail[]> {
  const response = await fetch(`${AUTH}/emulator/v1/projects/demo-thanal/oobCodes`);
  const { oobCodes } = (await response.json()) as { oobCodes: Mail[] };
  return oobCodes.filter((m) => m.email === email);
}

const localCopies = (page: Page) =>
  page.evaluate(async () => {
    const all = await indexedDB.databases();
    return all.filter((d) => d.name?.startsWith("firestore/")).length;
  });

const otherDevice = async (browser: Browser) => (await browser.newContext()).newPage();

const episode = (notes: string | null = null) => ({
  id: "e1",
  type: "migraine",
  status: "ended",
  startAt: new Date("2026-12-20T16:30:00Z"),
  startPrecision: "exact",
  startDate: "2026-12-20",
  endAt: null,
  endPrecision: null,
  endDate: null,
  timeZone: "Asia/Kolkata",
  painPeak: 0,
  symptomIds: ["nausea"],
  impact: null,
  notes,
  detailsDismissed: false,
});

test("sign up with email, agree, and log in on another device", async ({ page, browser }) => {
  const { email } = await signUp(page);
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await expect(button(page, "Agree and continue")).toBeDisabled();
  await expectNoSidewaysScroll(page);
  await agree(page);
  await expect
    .poll(async () => (await mailTo(email)).map((m) => m.requestType))
    .toEqual(["VERIFY_EMAIL"]);

  const other = await otherDevice(browser);
  await logIn(other, email);
  await expect(other).toHaveURL(/\/home$/);

  await page.goto("/settings?section=account");
  await button(page, "Send the email again").click();
  await expect(page.getByText("Sent. It may take")).toBeVisible();
  expect(await mailTo(email)).toHaveLength(2);
  await other.context().close();
});

test("the forms explain problems without revealing who has an account", async ({ page }) => {
  await page.goto("/signup");
  await fillIn(page, "ana", "short");
  await button(page, "Create account").click();
  await expect(page.getByText("Enter an email address")).toBeVisible();
  await expect(page.getByText("Use at least 8 characters.")).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
  await expectNoSidewaysScroll(page);

  const { email } = await signUp(page);
  await button(page, "Sign out").click();
  await expect(page).toHaveURL(/\/login$/);

  const answers: string[] = [];
  for (const address of [email, newEmail()]) {
    await logIn(page, address, "wrong-password");
    const alert = page.getByText("That email and password did not work.");
    await expect(alert).toBeVisible();
    answers.push((await alert.textContent())!);
  }
  expect(answers[0]).toBe(answers[1]);

  await page.goto("/signup");
  await fillIn(page, email, PASSWORD);
  await button(page, "Create account").click();
  await expect(page.getByText("If you may have signed up before")).toBeVisible();
});

test("reset a password, with the same answer for an unknown address", async ({ page }) => {
  const { email } = await signUp(page);
  await button(page, "Sign out").click();
  await expect(page).toHaveURL(/\/login$/);
  for (const address of [newEmail(), email]) {
    await page.goto("/reset-password");
    await page.getByLabel("Email").fill(address);
    await button(page, "Send reset link").click();
    await expect(page.getByText("If this address has an account")).toBeVisible();
  }
  await expectNoSidewaysScroll(page);

  const reset = (await mailTo(email)).find((m) => m.requestType === "PASSWORD_RESET")!;
  const link = new URL(reset.oobLink);
  link.searchParams.set("newPassword", "another-horse");
  expect((await fetch(`${AUTH}${link.pathname}${link.search}`)).ok).toBe(true);
  await logIn(page, email);
  await expect(page.getByText("That email and password did not work.")).toBeVisible();
  await logIn(page, email, "another-horse");
  await expect(page).toHaveURL(/\/welcome$/);
});

test("someone who declines can delete the sign-in account", async ({ page }) => {
  const user = await signUp(page);
  await button(page, "Delete sign-in account").click();
  await page.getByLabel("Password").fill("not-this-one");
  await button(page, "Delete everything").click();
  await expect(page.getByText("That password is not right.")).toBeVisible();
  await page.getByLabel("Password").fill(PASSWORD);
  await button(page, "Delete everything").click();
  await expect(introduction(page)).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/");
  await expect(userIdOf(user.email)).rejects.toThrow();
  expect(await recordsLeft(user)).toEqual([]);
});

test("the theme is kept, before the first paint and on another device", async ({
  page,
  browser,
  colorScheme,
}) => {
  const user = await signUp(page);
  const { email } = user;
  await agree(page);
  await page.goto("/settings?section=appearance");
  const [name, colour] = colorScheme === "dark" ? ["Light", LIGHT] : ["Dark", DARK];
  await page.getByRole("radio", { name }).check();
  await expect(page.locator("body")).toHaveCSS("background-color", colour);
  // Another device can only learn it once it has reached the server.
  await expect.poll(() => profileFieldOnServer(user, "theme")).toBe(name.toLowerCase());
  await expectNoSidewaysScroll(page);

  // Without the app's scripts, only the inline one can have set it.
  await page.route("**/_next/static/**/*.js*", (route) => route.abort());
  await page.goto("/settings?section=appearance");
  await expect(page.locator("html")).toHaveAttribute("data-theme", name.toLowerCase());
  await expect(page.locator("body")).toHaveCSS("background-color", colour);
  await page.unroute("**/_next/static/**/*.js*");

  const other = await otherDevice(browser);
  await logIn(other, email);
  await expect(other.locator("html")).toHaveAttribute("data-theme", name.toLowerCase());
  await other.context().close();

  await page.goto("/settings?section=appearance");
  await page.getByRole("radio", { name: "Same as this device" }).check();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme");
});

test("a page dimmed before signing up stays dark in the new account", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("thanal-theme", "dark"));
  const user = await signUp(page);
  await agree(page);
  await expect.poll(() => profileFieldOnServer(user, "theme")).toBe("dark");
  await expect(page.locator("body")).toHaveCSS("background-color", DARK);
});

test("the downloaded file has every record, even unreadable ones", async ({ page, colorScheme }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", [episode("Bright <light>")]);
  await seed(user, "medications", [{ id: "m1", fromTheFuture: "kept" }]);
  await page.goto("/settings?section=privacy");
  await expect(page.getByText("It is not protected").first()).toBeVisible();
  const started = page.waitForEvent("download");
  await button(page, "Download my data").click();
  const download = await started;
  expect(download.suggestedFilename()).toMatch(/^thanal-\d{4}-\d{2}-\d{2}\.json$/);
  const file = JSON.parse(await readFile(await download.path(), "utf8"));
  expect(file).toMatchObject({
    complete: true,
    email: user.email,
    profile: { theme: newTheme(colorScheme) },
    records: {
      episodes: [
        {
          id: "e1",
          startAt: "2026-12-20T16:30:00.000Z",
          painPeak: 0,
          notes: "Bright <light>",
          impact: null,
        },
      ],
      medications: [{ id: "m1", fromTheFuture: "kept" }],
      medicationLogs: [],
      customOptions: [],
    },
  });
});

test("signing out offline warns about unsent changes, then clears the device", async ({
  page,
  context,
}) => {
  await startAsNewUser(page);
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("link", { name: "Account and security" }).click();
  // A page cannot be opened offline until there is a service worker (v1.1).
  await expect(button(page, "Sign out")).toBeVisible();
  await context.setOffline(true);
  // Every section opens without a connection, once Settings is open.
  await page.getByRole("main").getByRole("link", { name: "Settings" }).click();
  await page.getByRole("link", { name: "Appearance and comfort" }).click();
  await page.getByRole("radio", { name: "Dark" }).check();
  await page.getByRole("main").getByRole("link", { name: "Settings" }).click();
  await page.getByRole("link", { name: "Account and security" }).click();
  await button(page, "Sign out").click();
  await expect(page.getByText("Signing out now would lose them.")).toBeVisible();
  await button(page, "Wait, then sign out").click();
  await expect(page.getByText("Waiting for a connection.")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await button(page, "Stay signed in").click();
  await button(page, "Sign out").click();
  await button(page, "Wait, then sign out").click();
  await context.setOffline(false);
  await expect(page).toHaveURL(/\/login$/);
  await expect(button(page, "Sign in")).toBeEnabled();
  expect(await localCopies(page)).toBe(0);
});

test("signing out with nothing unsent works offline", async ({ page, context, colorScheme }) => {
  const user = await startAsNewUser(page);
  // Until the consent is stored, the app rightly warns about it. The browser
  // hears that it was stored a moment after the server has it.
  await expect.poll(() => profileFieldOnServer(user, "theme")).toBe(newTheme(colorScheme));
  await page.waitForTimeout(500);
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("link", { name: "Account and security" }).click();
  // A page cannot be opened offline until there is a service worker (v1.1).
  await expect(button(page, "Sign out")).toBeVisible();
  await page.evaluate(() => localStorage.setItem("thanal:still-going:e1", "x"));
  await context.setOffline(true);
  await button(page, "Sign out").click();
  await expect(page.getByText("You are signed out, and this device's copy")).toBeVisible();
  expect(await localCopies(page)).toBe(0);
  await context.setOffline(false);
  await expect(page).toHaveURL(/\/login$/);
  expect(await page.evaluate(() => Object.keys(localStorage))).not.toContain(
    "thanal:still-going:e1",
  );
});

test("signing out in one tab clears the device although another tab is open", async ({
  page,
  context,
}) => {
  await startAsNewUser(page);
  const second = await context.newPage();
  await second.goto("/settings?section=account");
  await expect(button(second, "Sign out")).toBeVisible();
  await page.goto("/settings?section=account");
  await button(page, "Sign out").click();
  for (const tab of [page, second]) {
    await expect(tab).toHaveURL(/\/login$/);
    await expect(button(tab, "Sign in")).toBeEnabled();
  }
  expect(await localCopies(page)).toBe(0);
});

test("deleting an account removes everything and clears a second device", async ({
  page,
  browser,
}) => {
  const user = await signUp(page);
  await agree(page);
  await seed(user, "episodes", [episode()]);
  await seed(user, "customOptions", [{ kind: "symptom", label: "Humming", archived: false }]);

  const other = await otherDevice(browser);
  const visited: string[] = [];
  other.on("framenavigated", (frame) => visited.push(new URL(frame.url()).pathname));
  await logIn(other, user.email);
  await expect(other).toHaveURL(/\/home$/);
  visited.length = 0;

  await page.goto("/settings?section=privacy");
  await button(page, "Delete account").click();
  await expect(page.getByText("It cannot be undone.")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await page.getByLabel("Password").fill(PASSWORD);
  await button(page, "Delete everything").click();
  await expect(introduction(page)).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/");
  expect(await localCopies(page)).toBe(0);
  expect(await recordsLeft(user)).toEqual([]);
  await expect(userIdOf(user.email)).rejects.toThrow();

  await expect(other).toHaveURL(/\/login$/, { timeout: 15_000 });
  await expect(button(other, "Sign in")).toBeEnabled();
  expect(await localCopies(other)).toBe(0);
  expect(visited).not.toContain("/welcome");
  expect(await recordsLeft(user)).toEqual([]);
  await other.context().close();
});

test("a device that was closed during the deletion clears its copy when opened", async ({
  page,
  browser,
}) => {
  const user = await signUp(page);
  await agree(page);
  const other = await otherDevice(browser);
  await logIn(other, user.email);
  await expect(other).toHaveURL(/\/home$/);
  await expect.poll(() => localCopies(other)).toBe(1);
  await other.goto("about:blank");

  await page.goto("/settings?section=privacy");
  await button(page, "Delete account").click();
  await page.getByLabel("Password").fill(PASSWORD);
  await button(page, "Delete everything").click();
  await expect(introduction(page)).toBeVisible();

  await other.goto("/home");
  await expect(other).toHaveURL(/\/login$/);
  await expect(button(other, "Sign in")).toBeEnabled();
  expect(await localCopies(other)).toBe(0);
  expect(await recordsLeft(user)).toEqual([]);
  await other.context().close();
});

test("a Google account is deleted after confirming with Google", async ({ page }) => {
  const user = await signInWithGoogleAsNewUser(page);
  await agree(page);
  await page.goto("/settings?section=account");
  await expect(page.getByText("This address is not confirmed yet.")).toBeHidden();
  await page.goto("/settings?section=privacy");
  await button(page, "Delete account").click();
  await expect(page.getByLabel("Password")).toBeHidden();
  const opened = page.waitForEvent("popup");
  await button(page, "Confirm with Google and delete everything").click();
  const google = await opened;
  // The emulator's window can show before its script is ready, so repeat.
  await expect(async () => {
    if (google.isClosed()) return;
    await google.getByText(user.email).click({ timeout: 500 });
    throw new Error("The window is still open");
  }).toPass({ intervals: [300] });
  await expect(introduction(page)).toBeVisible();
  expect(await recordsLeft(user)).toEqual([]);
  await expect(userIdOf(user.email)).rejects.toThrow();
});
