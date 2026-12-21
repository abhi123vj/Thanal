import { test as base, expect, type Page } from "@playwright/test";

/** Every spec imports `test` from here, so shared setup has one place. */
export const test = base.extend<{ clock: "24" | null; storeClock: void }>({
  // Tests of other things use 24-hour times; time-format.spec.ts tests the choice.
  clock: ["24", { option: true }],
  storeClock: [
    async ({ clock, context, baseURL }, use) => {
      if (clock) {
        await context.addCookies([{ name: "thanal-time-format", value: clock, url: baseURL! }]);
      }
      await use();
    },
    { auto: true },
  ],
});

const PROJECT = "demo-thanal";
const AUTH = `http://localhost:${process.env.AUTH_EMULATOR_PORT ?? 59099}`;
const FIRESTORE = `http://localhost:${process.env.FIRESTORE_EMULATOR_PORT ?? 58080}`;
const OWNER = { Authorization: "Bearer owner", "Content-Type": "application/json" };

export type User = { id: string; email: string };

export const PASSWORD = "e2e-password-1";

/**
 * Signs a new, invented person up with email and password, ending on
 * /welcome. Google sign-in loads scripts from the internet, which made every
 * test depend on the network, so only tests about Google use it.
 */
export async function signInAsNewUser(page: Page): Promise<User> {
  const email = `e2e-${crypto.randomUUID()}@example.com`;
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL(/\/welcome$/);
  return { id: await userIdOf(email), email };
}

/** The same person signing in again, for example on a second device. */
export async function signInAgain(page: Page, user: User): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

/** Through the emulator's stand-in for Google, ending on /welcome. */
export async function signInWithGoogleAsNewUser(page: Page): Promise<User> {
  const email = `e2e-${crypto.randomUUID()}@example.com`;
  await page.goto("/login");
  await chooseGoogleAccount(page, async (google) => {
    await google.getByRole("button", { name: "Add new account" }).click({ timeout: 500 });
    const field = google.locator("#email-input");
    await expect(field).toBeVisible({ timeout: 500 });
    await field.fill(email);
    await google.getByRole("button", { name: /sign in with google/i }).click({ timeout: 1000 });
  });
  await expect(page).toHaveURL(/\/welcome$/);
  return { id: await userIdOf(email), email };
}

/**
 * Opens the emulator's Google window and runs `choose` in it. The window can
 * show its buttons before its script is attached, and under load it sometimes
 * never becomes usable, so a stuck window is closed and opened again.
 */
export async function chooseGoogleAccount(
  page: Page,
  choose: (google: Page) => Promise<void>,
): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    // The Google script can take many seconds to arrive from the internet.
    const opened = page.waitForEvent("popup", { timeout: 20_000 });
    await page.getByRole("button", { name: "Continue with Google" }).click();
    let google: Page | undefined;
    try {
      google = await opened;
      const window = google;
      await expect(async () => {
        if (!window.isClosed()) await choose(window);
      }).toPass({ timeout: 10_000 });
      await window.waitForEvent("close", { timeout: 5000 }).catch(() => undefined);
      return;
    } catch (error) {
      if (attempt === 2) throw error;
      await google?.close().catch(() => undefined);
    }
  }
}

/** Signs in and agrees, ending on Home. */
export async function startAsNewUser(page: Page): Promise<User> {
  const user = await signInAsNewUser(page);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Agree and continue" }).click();
  await expect(page).toHaveURL(/\/home$/);
  return user;
}

export async function userIdOf(email: string): Promise<string> {
  const response = await fetch(
    `${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:query`,
    { method: "POST", headers: OWNER, body: "{}" },
  );
  const { userInfo } = (await response.json()) as {
    userInfo: { localId: string; email?: string }[];
  };
  const found = userInfo.find((u) => u.email === email);
  if (!found) throw new Error("No such account in the emulator");
  return found.localId;
}

type Value =
  | string
  | number
  | boolean
  | null
  | Date
  | readonly Value[]
  | { readonly [key: string]: Value };
const encode = (value: Value): object => {
  if (value === null) return { nullValue: null };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  if (typeof value === "number") return { integerValue: String(value) };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "object") {
    const fields = Object.entries(value).map(([k, v]) => [k, encode(v)]);
    return { mapValue: { fields: Object.fromEntries(fields) } };
  }
  return { stringValue: value as string };
};

/**
 * Writes records directly, past the rules, to set up a test. createdAt and
 * updatedAt are added. An open page shows them at once.
 */
export async function seed(
  user: User,
  collection: "episodes" | "medications" | "medicationLogs" | "customOptions" | "checkIns",
  records: ({ id?: string } & Record<string, Value>)[],
): Promise<void> {
  const now = new Date();
  const writes = records.map(({ id = crypto.randomUUID(), ...data }) => ({
    update: {
      name: `projects/${PROJECT}/databases/(default)/documents/users/${user.id}/${collection}/${id}`,
      fields: Object.fromEntries(
        Object.entries({ ...data, createdAt: now, updatedAt: now }).map(([k, v]) => [
          k,
          encode(v as Value),
        ]),
      ),
    },
  }));
  const response = await fetch(
    `${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents:commit`,
    { method: "POST", headers: OWNER, body: JSON.stringify({ writes }) },
  );
  if (!response.ok) throw new Error(`Seeding failed: ${response.status}`);
}

/** A field of the profile as the server has it, or undefined. */
export async function profileFieldOnServer(user: User, field: string): Promise<string | undefined> {
  const response = await fetch(
    `${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/users/${user.id}`,
    { headers: OWNER },
  );
  if (!response.ok) return undefined;
  const { fields } = (await response.json()) as { fields?: Record<string, { stringValue?: string }> };
  return fields?.[field]?.stringValue;
}

/** Every document path left under a user, including the profile. */
export async function recordsLeft(user: User): Promise<string[]> {
  const root = `${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/users/${user.id}`;
  const left: string[] = [];
  if ((await fetch(root, { headers: OWNER })).ok) left.push("profile");
  const response = await fetch(`${root}:listCollectionIds`, {
    method: "POST",
    headers: OWNER,
    body: "{}",
  });
  const { collectionIds = [] } = (await response.json()) as { collectionIds?: string[] };
  return [...left, ...collectionIds];
}

/** Fails if anything is wider than the 320 px screen. */
export async function expectNoSidewaysScroll(page: Page) {
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(page.viewportSize()!.width);
}
