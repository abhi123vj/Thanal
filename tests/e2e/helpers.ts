import { expect, type Page } from "@playwright/test";

const PROJECT = "demo-thanal";
const AUTH = `http://localhost:${process.env.AUTH_EMULATOR_PORT ?? 59099}`;
const FIRESTORE = `http://localhost:${process.env.FIRESTORE_EMULATOR_PORT ?? 58080}`;
const OWNER = { Authorization: "Bearer owner", "Content-Type": "application/json" };

export type User = { id: string; email: string };

/** Signs a new, invented person in through the emulator's stand-in for Google. */
export async function signInAsNewUser(page: Page): Promise<User> {
  const email = `e2e-${crypto.randomUUID()}@example.com`;
  await page.goto("/login");
  const opened = page.waitForEvent("popup");
  await page.getByRole("button", { name: "Continue with Google" }).click();
  const google = await opened;
  // The window shows its buttons before its script has attached to them, so a
  // click can do nothing. Repeat until it has an effect.
  const field = google.locator("#email-input");
  await expect(async () => {
    if (!(await field.isVisible())) {
      await google.getByRole("button", { name: "Add new account" }).click({ timeout: 500 });
    }
    await expect(field).toBeVisible({ timeout: 500 });
  }).toPass();
  await field.fill(email);
  const submit = google.getByRole("button", { name: /sign in with google/i });
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page).toHaveURL(/\/welcome$/);
  return { id: await userIdOf(email), email };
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

type Value = string | number | boolean | null | Date | string[];
const encode = (value: Value): object => {
  if (value === null) return { nullValue: null };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  if (typeof value === "number") return { integerValue: String(value) };
  if (typeof value === "boolean") return { booleanValue: value };
  return { stringValue: value };
};

/**
 * Writes records directly, past the rules, to set up a test. createdAt and
 * updatedAt are added. An open page shows them at once.
 */
export async function seed(
  user: User,
  collection: "episodes" | "medications" | "medicationLogs" | "customOptions",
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
