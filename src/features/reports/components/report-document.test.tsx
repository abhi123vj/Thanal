// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Episode, EpisodeFields } from "@/features/episodes/domain/episode";
import { dose, episode, TODAY } from "@/features/insights/domain/fixtures";
import type { DateRange } from "@/features/insights/domain/ranges";
import type { Dose, DoseFields, Medication } from "@/features/medications/domain/medication";
import type { Records } from "@/features/records/data/records";
import { addDays } from "@/lib/dates";
import { getText } from "@/lib/i18n";
import { reportChecks } from "../domain/checks";
import { doseTable, episodesFromBefore, episodesIn, episodeTable } from "../domain/tables";
import { ReportDocument } from "./report-document";

/** What was recorded must be what the report says (D-70). */
const range = { from: "2026-12-01", to: TODAY };
afterEach(cleanup);

function report(
  data: { episodes?: Episode[]; doses?: Dose[]; medications?: Medication[] },
  options: { notes?: boolean; name?: string; range?: DateRange } = {},
): string {
  const records: Records = {
    userId: "u", status: "ready", profile: null, episodes: [], medications: [], doses: [],
    customOptions: [], checkIns: [], pendingIds: new Set(), hasUnsynced: false, isComplete: true,
    failedCount: 0, unreadableCount: 0, ...data,
  };
  cleanup();
  render(
    <ReportDocument
      records={records}
      range={options.range ?? range}
      months={1}
      name={options.name}
      today={TODAY}
      includeNotes={options.notes ?? true}
      includeEpisodes
      warnings={[]}
    />,
  );
  return screen.getByRole("article").textContent!.replace(/\s+/g, " ");
}
const at = (time: string) => new Date(`${time}:00+05:30`);
const update = (id: string, time: string, pain: number | null, note: string | null = null) => ({
  id, at: at(time), pain, symptomIds: [], painLocationIds: [], note,
});
const medication = (change: Partial<Medication> = {}): Medication => ({
  id: "p1", name: "Propranolol", category: "preventive", usualDose: "40 mg", archived: false,
  startedOn: null, stoppedOn: null, ...change,
});

describe("every recorded field reaches the report and the spreadsheet", () => {
  const full = episode("a", ["2026-12-05", "22:00"], ["2026-12-06", "06:00"], {
    painPeak: 8, symptomIds: ["nausea"], impact: "in_bed", notes: "Long day",
    painLocationIds: ["forehead"], painQualityIds: ["throbbing"],
    aura: { present: "yes", typeIds: ["visual"] }, triggerIds: ["stress"],
    warning: { present: "yes", signIds: ["yawning", "flashes"], lead: "1h_to_6h" },
    reliefMethods: [{ id: "dark_room", helped: "some" }],
    updates: [update("u", "2026-12-06T01:15", 7, "Woke up")],
  });
  /** A new field does not compile until it says here where it is shown, or why not. */
  const expected: Record<keyof EpisodeFields, string[]> = {
    type: ["Migraine"], status: [], startAt: ["10:00 PM"], startPrecision: [],
    startDate: ["5 December 2026"], endAt: ["6:00 AM"], endPrecision: [],
    endDate: ["Ended: 6 Dec"], timeZone: [], painPeak: ["8 of 10"], symptomIds: ["Nausea"],
    impact: ["Stayed in bed"], notes: ["Long day"], painLocationIds: ["Forehead"],
    painQualityIds: ["Throbbing"], aura: ["Yes (Visual"], triggerIds: ["Stress"],
    warning: [
      "Signs before it began: Yes: Yawning a lot, Flashes or zigzags. First sign: 1 to 6 hours before",
    ],
    reliefMethods: ["Dark room (helped: A little)"],
    updates: ["7 at 6 Dec, 1:15 AM", "Woke up"], detailsDismissed: [],
  };
  const taken = dose("d", ["2026-12-05", "23:10"], {
    episodeId: "a", effect: "some", notes: "With food", sideEffects: "Sleepy",
  });
  const expectedDose: Record<keyof DoseFields, string[]> = {
    medicationId: [], medicationName: ["Sumatriptan"], category: ["For attacks"], dose: ["50 mg"],
    takenAt: ["11:10 PM"], takenPrecision: [], takenDate: ["5 December 2026"], timeZone: [],
    episodeId: [], effect: ["helped: A little"], notes: ["With food"], sideEffects: ["Sleepy"],
  };
  it("in the report", () => {
    const text = report({ episodes: [full], doses: [taken] });
    for (const part of [...Object.values(expected), ...Object.values(expectedDose)].flat()) {
      expect(text).toContain(part);
    }
  });
  it("in the spreadsheets", () => {
    const en = getText("en", "24");
    const rows = JSON.stringify([
      episodeTable(en, [full], [], true)[1], doseTable(en, [taken], [full], true)[1],
    ]);
    for (const part of [
      "Migraine", "2026-12-05", "22:00", "2026-12-06", "06:00", "8", "Nausea", "Stayed in bed",
      "Long day", "Forehead", "Throbbing", "Visual", "Yawning a lot; Flashes or zigzags",
      "1 to 6 hours before", "Stress", "Dark room (helped: A little)",
      "2026-12-06 01:15 7", "Woke up", "Sumatriptan", "For attacks", "50 mg", "23:10", "With food",
      "Sleepy",
    ]) {
      expect(rows).toContain(part);
    }
  });
  it("without notes, none of the person's own words are left", () => {
    const text = report({ episodes: [full], doses: [taken] }, { notes: false });
    for (const words of ["Long day", "Woke up", "With food", "Sleepy"]) {
      expect(text).not.toContain(words);
    }
  });
});

describe("cases where the report used to say something else", () => {
  it("counts a daily preventive apart from medication for attacks", () => {
    const doses = Array.from({ length: 20 }, (_, i) =>
      dose(`p${i}`, [addDays("2026-12-01", i), "08:00"], {
        medicationId: "p1", medicationName: "Propranolol", category: "preventive",
      }),
    );
    const text = report({ doses: [...doses, dose("t", ["2026-12-03", "10:00"])] });
    expect(text).toContain("Days with medication for attacks1 ");
    expect(text).toContain("Preventive doses logged20 doses on 20 days");
    expect(text).toContain("20 preventive doses are counted under Medication");
  });
  it("lists a preventive that has no doses logged", () => {
    const text = report({
      episodes: [episode("a", ["2026-12-05"], "unknown")],
      medications: [medication(), medication({ id: "p2", name: "Old one", stoppedOn: "2026-11-01" })],
    });
    expect(text).toContain("Propranolol. 40 mg. Dates not recorded");
    expect(text).not.toContain("Old one");
    expect(text).toContain("That does not mean none was taken");
  });
  it("says that days are a minimum when an end is missing", () => {
    const text = report({ episodes: [episode("a", ["2026-12-05", "08:00"], "ongoing")] });
    expect(text).toContain("Migraine days1 at least: 1 episode has no end recorded");
  });
  it("shows an episode from before the range whose days it counts", () => {
    const before = episode("a", ["2026-11-29", "20:00"], ["2026-12-02", "09:00"], { painPeak: 9 });
    const text = report({ episodes: [before] });
    expect(text).toContain("Migraine days2");
    expect(text).toMatch(/Episodes that began earlier.*29 November 2026.*9 of 10/);
  });
  it("marks what was noted or taken after the recorded end", () => {
    const e = episode("a", ["2026-12-05", "08:00"], ["2026-12-05", "10:00"], {
      painPeak: 6, updates: [update("u", "2026-12-05T11:30", 6)],
    });
    const text = report({ episodes: [e], doses: [dose("d", ["2026-12-05", "12:00"], { episodeId: "a" })] });
    expect(text).toContain("6 at 11:30 AM (after the recorded end)");
    expect(text).toContain("12:00 PM (after the recorded end): Sumatriptan");
  });
  it("shows both categories of a medication logged under two", () => {
    const text = report({
      doses: [dose("1", ["2026-12-05"]), dose("2", ["2026-12-06"], { category: "preventive" })],
    });
    expect(text).toContain("Sumatriptan (For attacks, Preventive)");
  });
  it("prints a name only when one is typed", () => {
    const episodes = [episode("a", ["2026-12-05"], "unknown")];
    expect(report({ episodes })).not.toContain("Name:");
    expect(report({ episodes }, { name: "Test Person" })).toContain("Name: Test Person");
  });
});

describe("signs before an episode", () => {
  const signs = (id: string, warning: Episode["warning"]) =>
    episode(id, ["2026-12-05", "08:00"], ["2026-12-05", "10:00"], { painPeak: 5, warning });
  it("keeps no, not sure and not recorded apart", () => {
    const text = report({
      episodes: [
        signs("a", { present: "yes", signIds: ["yawning"], lead: "under_1h" }),
        signs("b", { present: "yes", signIds: [], lead: null }),
        signs("c", { present: "no", signIds: [], lead: null }),
        signs("d", { present: "unsure", signIds: [], lead: null }),
        signs("e", null),
      ],
    });
    expect(text).toContain("Answered for 4 episodes. Signs noticed: 2. No signs: 1. Not sure: 1.");
    expect(text).toContain("From the 1 episode with signs named");
    expect(text).toContain("First sign: Less than 1 hour before (1 episode)");
    expect(text).toContain("this does not show that they lead to an attack");
  });
  it("says nothing when nobody answered", () => {
    expect(report({ episodes: [signs("a", null)] })).not.toContain("Signs before it began");
  });
});

describe("check before sharing", () => {
  const checks = (episodes: Episode[], doses: Dose[] = []) => {
    const found = reportChecks({ episodes, doses }, range);
    return [...found.episodes.map((c) => `${c.check}:${c.episodes.map((e) => e.id)}`), ...found.medications];
  };
  const fine = (id: string) =>
    episode(id, ["2026-12-05", "08:00"], ["2026-12-05", "10:00"], { painPeak: 5 });
  it("is quiet when nothing is missing", () => {
    expect(checks([fine("a")], [dose("d", ["2026-12-05", "09:00"], { episodeId: "a", effect: "none" })])).toEqual([]);
  });
  it("points to no aura beside flashes, and to nothing else about signs", () => {
    const no = { present: "no" as const, typeIds: [] };
    const saw = (signIds: string[]) => ({ present: "yes" as const, signIds, lead: null });
    expect(
      checks([
        { ...fine("both"), aura: no, warning: saw(["flashes"]) },
        { ...fine("other"), aura: no, warning: saw(["yawning"]) },
        { ...fine("unanswered"), warning: saw(["flashes"]) },
      ]),
    ).toEqual(["aura:both"]);
  });
  it("names each kind once, with its episodes", () => {
    expect(
      checks(
        [
          { ...fine("late"), updates: [update("u", "2026-12-05T12:00", 5)] },
          episode("open", ["2026-11-20", "08:00"], "ongoing", { painPeak: 5 }),
          episode("long", ["2026-12-10", "08:00"], ["2026-12-14", "08:00"], { painPeak: 5 }),
          episode("noEnd", ["2026-12-15"], "unknown"),
          fine("dose"),
          // Before the range and over: not in the report.
          episode("old", ["2026-11-01"], "unknown"),
        ],
        [
          dose("1", ["2026-12-05", "09:00"], { episodeId: "dose" }),
          dose("2", ["2026-12-06"], { category: "preventive", effect: "good" }),
        ],
      ),
    ).toEqual([
      "afterEnd:late", "open:open", "long:long", "noEnd:noEnd", "noWorst:noEnd", "unanswered:dose",
      "Sumatriptan",
    ]);
  });
});

/** Repeatable, so that a failure can be looked into. */
function random(seed: number) {
  let s = seed;
  return () => ((s = (s * 1_103_515_245 + 12_345) % 2_147_483_648) / 2_147_483_648);
}

it("agrees with a separate count of 60 made-up histories", () => {
  for (let person = 1; person <= 60; person++) {
    const next = random(person);
    const pick = (n: number) => Math.floor(next() * n);
    const episodes = Array.from({ length: pick(12) + 1 }, (_, i) => {
      const day = addDays("2026-11-20", pick(30));
      const kind = pick(5);
      return episode(
        `e${i}`, [day, "10:00"],
        kind === 0 ? "ongoing" : kind === 1 ? "unknown" : [addDays(day, pick(3)), "18:00"],
        { type: (["migraine", "headache", "unsure"] as const)[pick(3)], painPeak: pick(4) ? pick(11) : null },
      );
    });
    const doses = Array.from({ length: pick(20) }, (_, i) =>
      dose(`d${i}`, [addDays("2026-11-20", pick(30)), "11:00"], {
        category: (["acute", "preventive", "other"] as const)[pick(3)],
      }),
    );
    // Counted day by day, the slow way, without the app's own functions.
    const migraineDays = new Set<string>();
    for (const e of episodes.filter((x) => x.type === "migraine")) {
      for (let day = e.startDate; day <= (e.endDate ?? e.startDate); day = addDays(day, 1)) {
        if (range.from <= day && day <= range.to) migraineDays.add(day);
      }
    }
    const inRange = (day: string) => range.from <= day && day <= range.to;
    const acute = doses.filter((d) => d.category === "acute" && inRange(d.takenDate));
    const started = episodes.filter((e) => inRange(e.startDate));
    const pains = started.flatMap((e) => e.painPeak ?? []);

    report({ episodes, doses });
    const cell = (name: string) =>
      screen.getByRole("table", { name: "Summary figures" })
        .querySelectorAll("tr").values()
        .find((row) => row.firstElementChild?.textContent === name)
        ?.querySelector("td span.font-semibold")?.textContent ?? null;
    const where = `person ${person}`;
    expect(cell("Migraine days"), where).toBe(String(migraineDays.size));
    expect(cell("Episodes"), where).toBe(String(started.length));
    expect(cell("Highest severity"), where).toBe(pains.length ? String(Math.max(...pains)) : null);
    expect(cell("Doses for attacks"), where).toBe(String(acute.length));
    expect(cell("Days with medication for attacks"), where).toBe(
      String(new Set(acute.map((d) => d.takenDate)).size),
    );
    // Every episode that gives a figure is also listed.
    expect(screen.getAllByRole("article")[0]!.querySelectorAll("h3").length, where).toBe(
      episodesIn(episodes, range).length + episodesFromBefore(episodes, range).length,
    );
  }
});
