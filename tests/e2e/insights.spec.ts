import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { DOSES, episode, EPISODES } from "@/features/insights/domain/fixtures";
import { expectNoSidewaysScroll, seed, startAsNewUser, test } from "./helpers";

// Expected figures are worked out by hand in insights/domain/stats.test.ts.
test.use({ timezoneId: "Asia/Kolkata" });

async function openInsights(page: Page) {
  await page.clock.setFixedTime("2026-12-21T06:30:00Z");
  await page.getByRole("link", { name: "Insights" }).click();
  await expect(page.getByRole("heading", { name: "Insights" })).toBeVisible();
}
const card = (page: Page, name: string) =>
  page.locator("dl > div").filter({ has: page.getByText(name, { exact: true }) });
const months = (page: Page) => page.getByRole("table").locator("tbody tr");

test("figures, their basis, and the ranges", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", EPISODES);
  await seed(user, "medicationLogs", DOSES);
  await openInsights(page);

  await expect(page.getByRole("button", { name: "3 months" })).toHaveAttribute("aria-pressed", "true");
  await expect(card(page, "Migraine days")).toContainText("7");
  await expect(card(page, "Headache days (including migraine)")).toContainText("11");
  await expect(card(page, "Average severity")).toContainText("4.8out of 10, from 4 of 8 episodes");
  await expect(card(page, "Average duration")).toContainText("3 h 53 min");
  await expect(card(page, "Doses")).toContainText("5");
  await expect(page.getByText("That applies to 2 episodes here")).toBeVisible();
  await expect(page.getByText("4 doses on 3 days")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Nausea" })).toContainText("3 of 3");
  await expect(months(page)).toHaveText(["Oct 20263303", "Nov 20262235", "Dec 2026so far3213"]);
  await expectNoSidewaysScroll(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  // Only the first record's month onwards has data. December has 1 value for severity.
  await page.getByRole("button", { name: "1 month", exact: true }).click();
  await expect(card(page, "Average severity")).toContainText(
    "Needs 3 episodes with severity recorded. 1 so far.",
  );
  await expect(card(page, "Highest severity")).toContainText("5");
  await page.getByRole("button", { name: "6 months" }).click();
  await expect(months(page)).toHaveCount(6);
  await expect(months(page).first()).toHaveText("Jul 2026No data");
  await page.getByRole("button", { name: "12 months" }).click();
  await expect(months(page)).toHaveCount(12);
  await expectNoSidewaysScroll(page);
});

const DETAILED = [
  episode("L1", ["2026-12-05", "10:00"], ["2026-12-05", "12:00"], {
    painLocationIds: ["forehead", "neck"], reliefMethods: [{ id: "rest", helped: "yes" }],
  }),
  episode("L2", ["2026-12-08", "10:00"], ["2026-12-08", "12:00"], {
    painLocationIds: ["forehead"], reliefMethods: [{ id: "rest", helped: null }, { id: "dark_room", helped: "some" }],
  }),
  episode("L3", ["2026-10-08", "10:00"], ["2026-10-08", "12:00"], { painLocationIds: ["neck"] }),
];

test("where it hurt and relief, over own dates, agree with the report", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", DETAILED);
  await openInsights(page);
  const where = page.getByRole("region", { name: "Where it hurt" });
  await expect(where.getByRole("listitem")).toHaveText(["Forehead2 of 3", "Neck2 of 3"]);

  await page.getByRole("button", { name: "Choose dates" }).click();
  await page.getByLabel("First day").fill("2026-12-01");
  await expect(page.getByText("1 December 2026 to 21 December 2026")).toBeVisible();
  await expect(where.getByRole("listitem")).toHaveText(["Forehead2 of 2", "Neck1 of 2"]);
  // The count is written on the map, and more often is darker.
  await expect(where.locator("svg text")).toHaveText(["2", "1"]);
  const strength = async (id: string) =>
    Number(await where.locator(`[data-area="${id}"]`).getAttribute("data-strength"));
  expect(await strength("forehead")).toBeGreaterThan(await strength("neck"));
  expect(await strength("face")).toBe(0);
  const relief = page.getByRole("region", { name: "Other relief" });
  const lines = [
    /^Dark room: 1 episode\s*Did it help\? Yes 0, A little 1, No 0, no answer 0$/,
    /^Rest: 2 episodes\s*Did it help\? Yes 1, A little 0, No 0, no answer 1$/,
  ];
  await expect(relief.getByRole("listitem")).toHaveText(lines);
  await expectNoSidewaysScroll(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  // A range that cannot be used shows no figures.
  await page.getByLabel("First day").fill("2026-12-20");
  await page.getByLabel("Last day").fill("2026-12-19");
  await expect(page.getByRole("alert").filter({ hasText: "after the last day" })).toBeVisible();
  await expect(page.locator("dl")).toHaveCount(0);

  await page.getByRole("link", { name: "Create a report or export" }).click();
  // Insights has the same button, so wait for the page to change.
  await expect(page.getByRole("heading", { name: "Report", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Choose dates" }).click();
  await page.getByLabel("First day").fill("2026-12-01");
  const report = page.getByRole("article", { name: "Report preview" });
  await expect(report).toContainText("Forehead2 of 2");
  await expect(report).toContainText("Neck1 of 2");
  await expect(report.locator("svg text")).toHaveText(["2", "1"]);
  await expect(report).toContainText("Rest: 2 episodes");
  await expectNoSidewaysScroll(page);
});

test("the chart shows the same values as the table", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", EPISODES);
  await openInsights(page);
  await page.getByRole("button", { name: "6 months" }).click();
  const chart = page.getByRole("img", { name: /^Bar chart/ });
  const labels = (series: number) =>
    chart.locator(".recharts-label-list").nth(series).locator("text");
  // September to December. A bar of 0 has no label; the table has every value.
  await expect(labels(0)).toHaveText(["1", "3", "2", "2"]);
  await expect(labels(1)).toHaveText(["3", "1"]);
  await expect(months(page)).toHaveText([
    "Jul 2026No data", "Aug 2026No data", "Sept 20261101", "Oct 20263303", "Nov 20262235",
    "Dec 2026so far3213",
  ]);
  await expect(chart.getByText("no data")).toHaveCount(2);
  await expect(chart.getByText("so far")).toBeVisible();
});

test("says so when there is nothing", async ({ page }) => {
  const user = await startAsNewUser(page);
  await openInsights(page);
  await expect(page.getByText("Nothing recorded yet.")).toBeVisible();
  await seed(user, "episodes", [episode("old", ["2026-03-01", "10:00"], "unknown")]);
  await expect(page.getByText("Nothing recorded in this range.")).toBeVisible();
  await expect(page.locator("dl")).toHaveCount(0);
});

test("Home does not load the chart library", async ({ page }) => {
  const scripts: string[] = [];
  page.on("response", async (r) => {
    if (!r.url().includes("/_next/") || !r.url().includes(".js")) return;
    const text = await r.text().catch(() => "");
    if (text.includes("recharts-")) scripts.push(r.url());
  });
  const user = await startAsNewUser(page);
  await seed(user, "episodes", EPISODES);
  await expect(page.getByRole("heading", { name: "This month so far" })).toBeVisible();
  await page.waitForLoadState("load");
  expect(scripts).toEqual([]);
  await openInsights(page);
  // Proves the check above can see it.
  await expect.poll(() => scripts.length).toBeGreaterThan(0);
});
