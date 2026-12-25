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
const glance = (page: Page) => page.getByRole("region", { name: "At a glance" });
const figure = (page: Page, name: string) =>
  glance(page).locator("dl > div").filter({ has: page.getByText(name, { exact: true }) });
const months = (page: Page) =>
  page.getByRole("table", { name: "Episodes and headache days by month" }).locator("tbody tr");
const showMonthTable = (page: Page) =>
  page.getByRole("region", { name: "Days by month" }).getByRole("button", { name: "Show as a table" }).click();

test("figures, their basis, and the ranges", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", EPISODES);
  await seed(user, "medicationLogs", DOSES);
  await openInsights(page);

  await expect(page.getByRole("button", { name: "3 months" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Last 3 months, with this month so far")).toBeVisible();
  await expect(page.getByText("1 October 2026 to 21 December 2026 (82 days)")).toBeVisible();
  await expect(figure(page, "Migraine days")).toContainText("7");
  await expect(figure(page, "Headache days (including migraine)")).toContainText(
    "7 with migraine and 4 with another headache",
  );
  await expect(figure(page, "Episodes")).toContainText("8");
  await expect(figure(page, "Average severity")).toContainText("4.8out of 10, from 4 of 8 episodes");
  await expect(figure(page, "Average duration")).toContainText("3 h 53 min");
  await expect(figure(page, "Days with medication for attacks")).toContainText("35 doses");
  await expect(page.getByText("That applies to 2 episodes here")).toBeVisible();
  await expect(page.getByText("4 doses on 3 days")).toBeVisible();
  const symptoms = page.getByRole("region", { name: "Symptoms" });
  await expect(symptoms.getByRole("listitem").filter({ hasText: "Nausea" })).toHaveText("Nausea3 of 3");
  // What is recorded, and why some episodes have no length.
  const recorded = page.getByRole("region", { name: "How much is recorded" });
  await expect(recorded).toContainText("Severity4 of 8");
  await expect(recorded).toContainText(
    "4 episodes are left out: 1 still ongoing, 1 with no known end, 2 with a date but no time.",
  );
  // Too little for a pattern, and said kindly.
  await expect(page.getByText("There is not enough here yet to describe a pattern.")).toBeVisible();
  // 1 July to 21 September holds no record, which is not zero.
  await expect(page.getByRole("region", { name: "Compared with the period before" })).toContainText(
    "Not enough previous data to compare. Nothing is recorded for 1 July 2026 to 21 September 2026.",
  );
  await showMonthTable(page);
  await expect(months(page)).toHaveText(["Oct 20263303", "Nov 20262235", "Dec 2026so far3213"]);
  await expectNoSidewaysScroll(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  // Only the first record's month onwards has data. December has 1 value for severity.
  await page.getByRole("button", { name: "1 month", exact: true }).click();
  await expect(page.getByText("This month so far", { exact: true }).first()).toBeVisible();
  await expect(figure(page, "Average severity")).toContainText(
    "Needs 3 episodes with severity recorded. 1 so far.",
  );
  await expect(figure(page, "Highest severity")).toContainText("5");
  // The same days of November: 5 headache days then, 3 now.
  await expect(figure(page, "Headache days (including migraine)")).toContainText("2 fewer");
  const comparison = page.getByRole("region", { name: "Compared with the period before" });
  await expect(comparison.getByRole("row", { name: /^Headache days/ })).toHaveText(
    "Headache days (including migraine)352 fewer",
  );
  await expect(comparison.getByRole("row", { name: /^Days with medication/ })).toContainText(
    "Not enough recorded",
  );
  await page.getByRole("button", { name: "6 months" }).click();
  await expect(months(page)).toHaveCount(6);
  await expect(months(page).first()).toHaveText("Jul 2026No data");
  await expect(months(page).nth(2)).toHaveText("Sept 2026from 30 Sept1101");
  await expect(page.getByText("Jul 2026 to Aug 2026: No data")).toBeVisible();
  await page.getByRole("button", { name: "12 months" }).click();
  await expect(months(page)).toHaveCount(12);
  await expectNoSidewaysScroll(page);
});

test("a month opens its episodes and is compared only when both months are whole", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", EPISODES);
  await openInsights(page);
  const section = page.getByRole("region", { name: "Days by month" });
  // The latest month with records is open at first, and it is not over yet.
  await expect(section.getByRole("heading", { name: "December 2026" })).toBeVisible();
  await expect(section).toContainText("This month is not over");
  await section.getByRole("button", { name: /^Nov 2026/ }).click();
  await expect(section.getByRole("button", { name: /^Nov 2026/ })).toHaveAttribute("aria-pressed", "true");
  const panel = section.getByRole("region", { name: "November 2026" });
  await expect(panel).toContainText("Compared with October 2026");
  await expect(panel).toContainText("Migraine days: 1 fewer");
  await expect(panel).toContainText("Headache days (including migraine): 2 more");
  // D began on 31 October and ran into November.
  await expect(panel.getByRole("link")).toHaveCount(3);
  await expect(panel).toContainText("began before the month");
  await panel.getByRole("link").first().click();
  await expect(page).toHaveURL(/\/episodes\//);
});

test("severity and duration, by episode and in groups", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", EPISODES);
  await openInsights(page);
  const pain = page.getByRole("region", { name: "Pain level" });
  // B 6, C 0, D 8, H 5. A's 9 is from September.
  await expect(pain.locator("[data-score]")).toHaveText(
    ["10", "1", "2", "3", "4", "15", "16", "7", "18", "9", "10"],
  );
  await expect(pain).toContainText("4 episodes without a severity left out.");
  await pain.getByRole("tab", { name: "By month" }).click();
  await expect(pain.getByRole("row")).toHaveText([
    "MonthAverageHighestRecorded in", "Oct 20264.783 of 3",
    // The dash is read out as "Not enough recorded".
    "Nov 2026–Not enough recorded–Not enough recorded0 of 2", "Dec 2026–Not enough recorded51 of 3",
  ]);
  const duration = page.getByRole("region", { name: "Duration" });
  await expect(duration.locator("[data-band]")).toHaveText([
    "Under 1 hour0", "1 to under 4 hours2", "4 to under 12 hours2", "12 to under 24 hours0",
    "24 hours or more0",
  ]);
  await expect(duration).toContainText("Median duration3 hhalf lasted this long or less");
  await expect(duration).toContainText("Longest duration8 hstarted 31 October 2026");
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
  await where.getByRole("button", { name: /^Neck/ }).click();
  await expect(where.getByRole("button", { name: /^Neck/ })).toContainText("2 migraine, 0 other or not sure");
  await expect(where.locator("[data-area=neck]").first()).toHaveCSS("stroke-width", "5px");
  await expect(where).toContainText("Neither side marked3 of 3");
  await where.getByRole("button", { name: /^Neck/ }).click();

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

  // The report opens on the last dates that could be used.
  await page.getByLabel("Last day").fill("2026-12-21");
  await page.getByLabel("First day").fill("2026-12-01");
  await page.getByRole("link", { name: "Create a report or export" }).click();
  // Insights has the same button, so wait for the page to change.
  await expect(page.getByRole("heading", { name: "Report", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose dates" })).toHaveAttribute("aria-pressed", "true");
  const report = page.getByRole("article", { name: "Report preview" });
  await expect(report).toContainText("Forehead2 of 2");
  await expect(report).toContainText("Neck1 of 2");
  await expect(report.locator("svg text")).toHaveText(["2", "1"]);
  await expect(report).toContainText("Rest: 2 episodes");
  await expectNoSidewaysScroll(page);
});

test("the month bars show the same values as the table", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", EPISODES);
  await openInsights(page);
  await page.getByRole("button", { name: "6 months" }).click();
  const bars = page.getByRole("list", { name: "Days by month" });
  await expect(bars.getByRole("button")).toHaveText([
    "Sept 2026 from 30 Sept 1 day · 1 episode", "Oct 2026 3 days · 3 episodes",
    "Nov 2026 5 days · 2 episodes", "Dec 2026 so far 3 days · 3 episodes",
  ]);
  // November: 2 migraine days and 3 others, in that order, with stripes for the others.
  const november = bars.getByRole("button", { name: /^Nov/ }).locator("[data-part]");
  await expect(november).toHaveCount(2);
  await expect(november.last()).toHaveAttribute("data-part", "other");
  await showMonthTable(page);
  await expect(months(page)).toHaveText([
    "Jul 2026No data", "Aug 2026No data", "Sept 2026from 30 Sept1101", "Oct 20263303",
    "Nov 20262235", "Dec 2026so far3213",
  ]);
});

test("in Malayalam, nothing runs off the screen", async ({ page, context, baseURL }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", EPISODES);
  await seed(user, "medicationLogs", DOSES);
  await context.addCookies([{ name: "thanal-language", value: "ml", url: baseURL! }]);
  await page.clock.setFixedTime("2026-12-21T06:30:00Z");
  await page.goto("/insights");
  await expect(page.getByRole("region", { name: "ഒറ്റനോട്ടത്തിൽ" })).toContainText("Migraine ദിവസങ്ങൾ");
  await expect(page.getByText("കഴിഞ്ഞ 3 മാസം, ഈ മാസം ഇതുവരെ ഉൾപ്പെടെ")).toBeVisible();
  await expectNoSidewaysScroll(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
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
  // Not even Insights, until someone asks for the episodes over time.
  await page.waitForLoadState("load");
  expect(scripts).toEqual([]);
  await page.getByRole("region", { name: "Pain level" }).getByRole("tab", { name: "Over time" }).click();
  // Proves the check above can see it.
  await expect.poll(() => scripts.length).toBeGreaterThan(0);
});
