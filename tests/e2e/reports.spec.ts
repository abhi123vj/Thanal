import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import type { Episode } from "@/features/episodes/domain/episode";
import { DOSES, dose, episode, EPISODES } from "@/features/insights/domain/fixtures";
import { addDays } from "@/lib/dates";
import { expectNoSidewaysScroll, seed, startAsNewUser, test, type User } from "./helpers";

test.use({ timezoneId: "Asia/Kolkata" });

const MALAYALAM = "ഉച്ചയ്ക്ക് ശേഷം കടുത്ത തലവേദന, വെളിച്ചം സഹിക്കാൻ കഴിഞ്ഞില്ല.";

async function open(page: Page, name: "Insights" | "Report") {
  await page.clock.setFixedTime("2026-12-21T06:30:00Z");
  await page.goto(name === "Insights" ? "/insights" : "/reports");
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
}
const report = (page: Page) => page.getByRole("article", { name: "Report preview" });

test("the report matches Insights and has every part", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", EPISODES);
  await seed(user, "medicationLogs", DOSES);
  await open(page, "Insights");
  await page.getByRole("region", { name: "Days by month" }).getByRole("button", { name: "Show as a table" }).click();
  const months = await page.getByRole("table", { name: /by month/ }).locator("tbody tr").allTextContents();

  await page.getByRole("link", { name: "Create a report or export" }).click();
  const summary = report(page).getByRole("table", { name: "Summary figures" }).locator("tr");
  await expect(summary).toHaveCount(10);
  const rows = await summary.evaluateAll((all) =>
    all.map((r) => [...r.children].map((x) => x.textContent!.trim()).join(" | ")),
  );
  // The same figures, and their basis, as on Insights (stats.test.ts and insights.test.ts).
  expect(rows).toEqual([
    "Migraine days | 7 at least: 2 episodes have no end recorded, so only the first day is counted",
    "Headache days (including migraine) | 11 at least: 2 episodes have no end recorded, so only the first day is counted",
    "Episodes | 8 plus 1 that started before this range and adds to its days",
    "Average severity | 4.8 out of 10, from 4 of 8 episodes",
    "Highest severity | 8 out of 10, from 4 of 8 episodes",
    "Average duration | 3 h 53 min from 4 of 8 episodes",
    "Median duration | 3 h half lasted this long or less",
    "Longest duration | 8 h started 31 October 2026",
    "Days with medication for attacks | 3", "Doses for attacks | 5",
  ]);
  await expect(
    report(page).getByRole("table", { name: /by month/ }).locator("tbody tr"),
  ).toHaveText(months);

  const text = report(page);
  for (const part of [
    "1 October 2026 to 21 December 2026 (82 days)", "recorded by the person themselves",
    "This is a personal record, not a diagnosis. Discuss this with your doctor.",
    "Stayed in bed2 episodes", "Not recorded5 episodes",
    "Nausea3 of 3", "Yes 2, A little 1, No 0, not recorded 1", "Yes 0, A little 0, No 1",
    "Severity: 0 of 10 (no pain)", "Severity: Not recorded",
    "Not enough previous data to compare", "Severity4 of 8", "1 still ongoing, 1 with no known end",
    // Doses linked to an episode have their time.
    "Medication: 5 October 2026, 10:30: Sumatriptan 50 mg, helped: Yes; 5 October 2026, 13:00",
  ]) {
    await expect(text).toContainText(part);
  }
  // Its days are counted, so it is shown, apart from those the figures describe.
  await expect(text).toContainText("Episodes that began earlier");
  // What is worth a look first is on the page, never on paper.
  const checks = page.getByRole("region", { name: "Check before sharing" });
  await expect(checks).toContainText("1 episode is still open");
  await expect(checks).toContainText("1 episode has no end");
  await page.getByLabel("Name on the report (optional)").fill("Test Person");
  await expect(text).toContainText("Name: Test Person");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/report.png`, fullPage: true });
  await page.emulateMedia({ media: "print" });
  await expect(checks).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  await expectNoSidewaysScroll(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("the report follows the range chosen on Insights, and can leave out each episode", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", [
    episode("u", ["2026-12-10", "10:00"], ["2026-12-10", "14:00"], {
      painPeak: 7,
      updates: [
        { id: "1", at: new Date("2026-12-10T05:00:00Z"), pain: 4, symptomIds: [], painLocationIds: [], note: null },
        { id: "2", at: new Date("2026-12-10T06:15:00Z"), pain: 7, symptomIds: [], painLocationIds: [], note: "Worse with light" },
      ],
    }),
  ]);
  await open(page, "Insights");
  await page.getByRole("button", { name: "1 month", exact: true }).click();
  await page.getByRole("link", { name: "Create a report or export" }).click();
  await expect(page.getByRole("button", { name: "1 month", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(report(page)).toContainText("1 December 2026 to 21 December 2026 (21 days)");
  await expect(report(page)).toContainText("Pain noted along the way: 4 at 10:30, 7 at 11:45");
  await expect(report(page)).toContainText("Note at 11:45: Worse with light");
  await page.getByRole("checkbox", { name: "Include each episode" }).uncheck();
  await expect(report(page)).not.toContainText("Pain noted along the way");
  await expect(report(page)).toContainText("Individual episodes and doses are left out");
  // The figures stay.
  await expect(report(page).getByRole("row", { name: /^Episodes/ }).first()).toContainText("1");
});

test("notes can be left out, and files download", async ({ page }) => {
  const user = await startAsNewUser(page);
  const notes = `=1+1 "quoted"\n${MALAYALAM}`;
  await seed(user, "episodes", [
    episode("a", ["2026-12-01", "10:00"], ["2026-12-01", "14:00"], { painPeak: 7, notes }),
  ]);
  await seed(user, "medicationLogs", [
    dose("d", ["2026-12-01", "11:00"], { episodeId: "a", notes: "after food" }),
  ]);
  await open(page, "Report");
  await expect(report(page)).toContainText(MALAYALAM);
  await expect(report(page)).toContainText("after food");

  const save = async (name: string) => {
    const started = page.waitForEvent("download");
    await page.getByRole("button", { name }).click();
    const file = await started;
    return { name: file.suggestedFilename(), text: await readFile(await file.path(), "utf8") };
  };
  const episodes = await save("Episodes");
  expect(episodes.name).toBe("thanal-episodes-2026-10-01-to-2026-12-21.csv");
  expect(episodes.text.startsWith('\uFEFF"Start date"')).toBe(true);
  // Notes, then the two columns from updates, which this episode has none of.
  expect(episodes.text).toContain(`"'=1+1 ""quoted""\n${MALAYALAM}","",""\r\n`);
  expect(episodes.text).toContain('"2026-12-01","10:00","Exact","2026-12-01","14:00"');
  expect((await save("Doses")).text).toContain('"Sumatriptan","For attacks","50 mg"');

  await page.getByRole("checkbox", { name: "Include notes" }).uncheck();
  await expect(report(page)).not.toContainText(MALAYALAM);
  await expect(report(page)).not.toContainText("after food");
  expect((await save("Episodes")).text).not.toContain("quoted");
  expect((await save("Doses")).text).not.toContain("after food");
});

test("own dates, and a range with nothing in it", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", EPISODES);
  await open(page, "Report");
  await page.getByRole("button", { name: "Choose dates" }).click();
  await page.getByLabel("First day").fill("2026-11-10");
  await page.getByLabel("Last day").fill("2026-11-12");
  await expect(report(page)).toContainText("10 November 2026 to 12 November 2026");
  // The first table is the summary; the comparison follows it.
  await expect(report(page).getByRole("row", { name: /^Headache days/ }).first()).toContainText(
    "3",
  );
  await expectNoSidewaysScroll(page);

  await page.getByLabel("First day").fill("2026-11-13");
  await expect(page.getByRole("alert").filter({ hasText: "after the last day" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save as PDF" })).toBeDisabled();

  await page.getByLabel("Last day").fill("2026-11-14");
  await expect(page.getByText("Nothing recorded in this range, so")).toBeVisible();
  for (const name of ["Save as PDF", "Episodes", "Doses"]) {
    await expect(page.getByRole("button", { name })).toBeDisabled();
  }
  await expect(report(page)).toHaveCount(0);
});

test("Save as PDF opens the print dialog with a named file", async ({ page }) => {
  const user = await startAsNewUser(page);
  await seed(user, "episodes", EPISODES);
  await open(page, "Report");
  await page.evaluate(() => {
    window.print = () => {
      document.body.dataset.printed = document.title;
      window.dispatchEvent(new Event("afterprint"));
    };
  });
  const title = await page.title();
  await page.getByRole("button", { name: "Save as PDF" }).click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-printed", "thanal-report-2026-10-01-to-2026-12-21",
  );
  expect(await page.title()).toBe(title);
});

/** The D-17 spike. Set PDF_DIR to keep the files and look at them. */
async function seedMany(user: User, count: number) {
  const episodes: Episode[] = Array.from({ length: count }, (_, i) => {
    const date = addDays("2026-12-20", -Math.floor((i * 80) / count));
    return episode(
      `e${i}`,
      i % 7 === 0 ? [date] : [date, "14:00", i % 3 ? "exact" : "approximate"],
      i % 5 === 0 ? "unknown" : [date, "18:30"],
      {
        type: i % 4 === 3 ? "headache" : "migraine",
        painPeak: i % 6 === 5 ? null : i % 11,
        symptomIds: i % 3 ? ["nausea", "light_sensitivity", "neck_stiffness"] : [],
        impact: i % 2 ? "reduced" : null,
        notes: i % 4 === 0 ? `${i}. ${MALAYALAM} `.repeat(i % 40 === 0 ? 25 : 1).trim() : null,
      },
    );
  });
  await seed(user, "episodes", episodes);
  await seed(
    user,
    "medicationLogs",
    episodes
      .filter((_, i) => i % 2 === 0)
      .map((e, i) =>
        dose(`d${i}`, [e.startDate, "15:00"], {
          episodeId: i % 9 ? e.id : null,
          effect: (["good", "some", "none", null] as const)[i % 4],
        }),
      ),
  );
}

for (const count of [1, 30, 200]) {
  test(`prints ${count} episodes on A4 and Letter`, async ({ page }, info) => {
    const user = await startAsNewUser(page);
    await seedMany(user, count);
    await open(page, "Report");
    await expect(report(page).getByRole("heading", { level: 3 })).toHaveCount(count);
    await expect(report(page).getByRole("row", { name: /^Doses/ })).toContainText(
      String(Math.ceil(count / 2)),
    );
    await expect(report(page)).not.toContainText("could not check");
    for (const format of ["A4", "Letter"] as const) {
      const path = `${process.env.PDF_DIR ?? info.outputDir}/${count}-${format}-${info.project.name}.pdf`;
      const pdf = await page.pdf({ path, format, preferCSSPageSize: false });
      expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    }
    await page.emulateMedia({ media: "print" });
    await expect(report(page)).toBeVisible();
    await expect(report(page)).toHaveCSS("color", "rgb(0, 0, 0)");
    for (const hidden of ["Save as PDF", "Episodes", "Choose dates"]) {
      await expect(page.getByRole("button", { name: hidden, exact: true })).toBeHidden();
    }
    await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
  });
}
