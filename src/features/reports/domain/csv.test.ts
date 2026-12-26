import { describe, expect, it } from "vitest";
import { dose, DOSES, episode, EPISODES, TODAY } from "../../insights/domain/fixtures";
import { episodeStats, medicationStats } from "../../insights/domain/stats";
import { toCsv } from "./csv";
import { dosesIn, doseTable, episodesIn, episodeTable } from "./tables";
import { getText } from "@/lib/i18n";

const en = getText("en");

const range = { from: "2026-10-01", to: TODAY };

describe("CSV text", () => {
  it("starts with a byte-order mark, quotes every field and ends lines with CRLF", () => {
    const csv = toCsv([["a", 1, null], ["b", 0, ""]]);
    expect(csv).toBe('\uFEFF"a","1",""\r\n"b","0",""\r\n');
    expect([...new TextEncoder().encode(csv).slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  });
  it.each(["=1+1", "+1", "-1 tablet", "@SUM(A1)", "\t=1", "\r=1"])("disarms %j", (text) => {
    expect(toCsv([[text]])).toBe(`\uFEFF"'${text}"\r\n`);
  });
  it("leaves the same characters alone further in", () => {
    expect(toCsv([["a=b-c@d", " =1"]])).toBe('\uFEFF"a=b-c@d"," =1"\r\n');
  });
  it("keeps quotes, commas, line breaks and Malayalam", () => {
    expect(toCsv([['said "no", then\nslept', "തലവേദന, ഓക്കാനം"]])).toBe(
      '\uFEFF"said ""no"", then\nslept","തലവേദന, ഓക്കാനം"\r\n',
    );
    expect(toCsv([['="x"']])).toBe('\uFEFF"\'=""x"""\r\n');
  });
});

describe("tables", () => {
  it("lists what the figures count, oldest first", () => {
    const episodes = episodesIn(EPISODES, range);
    expect(episodes.map((e) => e.id).join("")).toBe("BCDEFGIH");
    expect(episodes).toHaveLength(episodeStats(EPISODES, range).episodes);
    expect(dosesIn(DOSES, range)).toHaveLength(medicationStats(DOSES, range).doses);
  });
  it("writes an episode, with blanks for what was not recorded", () => {
    const custom = [
      { id: "c1", kind: "symptom" as const, label: "Yawning", archived: true },
      { id: "t1", kind: "trigger" as const, label: "Late night", archived: false },
    ];
    const [header, full, open] = episodeTable(
      en,
      [
        episode("1", ["2026-10-31", "22:00", "approximate"], ["2026-11-01", "06:00"], {
          painPeak: 0, symptomIds: ["nausea", "c1"], impact: "in_bed", notes: "=1",
          painLocationIds: ["forehead", "temple_left"], painQualityIds: ["throbbing"],
          aura: { present: "yes", typeIds: ["visual"] }, triggerIds: ["stress", "t1"],
          warning: { present: "yes", signIds: ["yawning", "thirst"], lead: "over_24h" },
          reliefMethods: [{ id: "dark_room", helped: "some" }, { id: "rest", helped: null }],
        }),
        episode("2", ["2026-11-10"], "unknown"),
      ],
      custom,
      true,
    );
    expect(header).toHaveLength(25);
    expect(full).toEqual([
      "2026-10-31", "22:00", "Approximate", "2026-11-01", "06:00", "Exact", "Asia/Kolkata",
      "Ended", "Migraine", 480, 0, "Nausea; Yawning", "Stayed in bed",
      "Forehead; Left temple", "Throbbing or pulsing", "Yes", "Visual, such as flashing lights or zigzags",
      "Yes", "Yawning a lot; Thirst", "More than a day before",
      "Stress; Late night", "Dark room (helped: A little); Rest", "=1", "", "",
    ]);
    // The placeholder noon of a date-only start is not exported.
    expect(open).toEqual([
      "2026-11-10", null, "Date only", null, null, null, "Asia/Kolkata", "Ended", "Migraine",
      null, null, "", null, "", "", null, "", null, "", null, "", "", null, "", "",
    ]);
  });
  it("writes timed pain and notes from updates, oldest first", () => {
    const at = (time: string) => new Date(`2026-12-01T${time}:00+05:30`);
    const [, row] = episodeTable(
      en,
      [
        episode("1", ["2026-12-01", "10:00"], "ongoing", {
          updates: [
            { id: "b", at: at("12:15"), pain: 7, symptomIds: [], painLocationIds: [], note: "worse" },
            { id: "a", at: at("10:30"), pain: 4, symptomIds: [], painLocationIds: [], note: null },
          ],
        }),
      ],
      [],
      true,
    );
    expect(row!.slice(-2)).toEqual(["10:30 4; 12:15 7", "12:15 worse"]);
  });
  it("dates what was noted on a later day than the start", () => {
    const [, row] = episodeTable(
      en,
      [
        episode("1", ["2026-12-01", "22:00"], ["2026-12-02", "09:00"], {
          updates: [
            { id: "a", at: new Date("2026-12-01T22:30:00+05:30"), pain: 4, symptomIds: [], painLocationIds: [], note: null },
            { id: "b", at: new Date("2026-12-02T06:15:00+05:30"), pain: 7, symptomIds: [], painLocationIds: [], note: null },
          ],
        }),
      ],
      [],
      false,
    );
    expect(row!.at(-1)).toBe("22:30 4; 2026-12-02 06:15 7");
  });
  it("writes a dose", () => {
    const list = [dose("1", ["2026-10-05", "10:30"], { episodeId: "B", effect: "some", notes: "n" })];
    expect(doseTable(en, list, EPISODES, true)[1]).toEqual([
      "2026-10-05", "10:30", "Exact", "Asia/Kolkata", "Sumatriptan", "For attacks", "50 mg",
      "A little", null, "2026-10-05", "n",
    ]);
  });
  it("leaves notes out completely when asked", () => {
    const tables = [
      episodeTable(en, [episode("1", ["2026-11-10"], "unknown", { notes: "secret" })], [], false),
      doseTable(en, [dose("1", ["2026-11-10"], { notes: "secret", sideEffects: "secret" })], [], false),
    ];
    for (const table of tables) {
      expect(toCsv(table)).not.toMatch(/secret|Notes/);
      expect(table[0]).toHaveLength(table[1]!.length);
    }
  });
});
