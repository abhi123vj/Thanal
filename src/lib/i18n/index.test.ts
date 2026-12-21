import { describe, expect, it } from "vitest";
import { getText } from ".";
import { clockIn } from "./clock";
import { languageIn, preferredLocale } from "./language";
import en from "./messages/en.json";
import ml from "./messages/ml.json";
import { parseDate, parseTime } from "./typed";

const english = getText("en");
const malayalam = getText("ml");

describe("the two message files", () => {
  const flat = (o: object, prefix = ""): [string, string][] =>
    Object.entries(o).flatMap(([key, value]) =>
      typeof value === "object" ? flat(value, `${prefix}${key}.`) : [[`${prefix}${key}`, value]],
    );
  const names = (message: string) =>
    [...message.matchAll(/\{(\w+)\s*[,}]/g)].map((m) => m[1]).sort();
  const malayalamOf = new Map(flat(ml));

  it("have the same messages", () => {
    expect([...malayalamOf.keys()].sort()).toEqual(flat(en).map(([key]) => key).sort());
  });

  it.each(flat(en))("%s fills in the same values", (key, message) => {
    const translated = malayalamOf.get(key) ?? "";
    // A select or plural may word each case differently, but must use the same names.
    for (const name of names(translated)) expect(names(message)).toContain(name);
    expect(translated.includes("<hidden>")).toBe(message.includes("<hidden>"));
  });
});

describe("dates and durations", () => {
  it("writes them in English", () => {
    expect(english.date("2026-12-20")).toBe("20 December 2026");
    expect(english.weekday("2026-12-21")).toBe("Monday, 21 December");
    expect(english.month("2026-12")).toBe("December 2026");
    expect(english.duration(45 * 60_000)).toBe("45 min");
    expect(english.duration(4.5 * 3_600_000)).toBe("4 h 30 min");
    expect(english.duration(24 * 3_600_000)).toBe("1 day");
    expect(english.duration(74 * 3_600_000)).toBe("3 days 2 h");
    expect(english.duration(74 * 3_600_000 + 5 * 60_000)).toBe("3 days 2 h 5 min");
    expect(english.duration(0)).toBe("0 min");
  });

  it("writes them in Malayalam, with the digits 0 to 9", () => {
    expect(malayalam.date("2026-12-20")).toBe("2026 ഡിസംബർ 20");
    expect(malayalam.month("2026-12")).toContain("ഡിസംബർ");
    expect(malayalam.duration(4.5 * 3_600_000)).toBe("4 മണിക്കൂർ 30 മിനിറ്റ്");
    expect(malayalam.number(2000)).toBe("2,000");
  });

  it("says when a time is approximate", () => {
    expect(english.about("22:00", true)).toBe("about 22:00");
    expect(english.about("22:00", false)).toBe("22:00");
    expect(malayalam.about("22:00", true)).toBe("ഏകദേശം 22:00");
  });
});

describe("times", () => {
  it.each([["00:05", "12:05 AM"], ["09:30", "9:30 AM"], ["12:00", "12:00 PM"], ["23:59", "11:59 PM"]])(
    "writes %s as %s, or as it is in 24-hour format",
    (time, twelve) => {
      for (const locale of ["en", "ml"] as const) {
        expect(getText(locale).time(time).replace("\u00a0", " ")).toBe(twelve);
        expect(getText(locale, "24").time(time)).toBe(time);
        expect(parseTime(getText(locale).time(time))).toBe(time);
      }
    },
  );

  it("reads what people type, and waits for the rest", () => {
    expect(["2:30 pm", "2.30PM", "14:30", "2pm", "12 am"].map(parseTime)).toEqual(
      ["14:30", "14:30", "14:30", "14:00", "00:00"],
    );
    expect(["", "2", "2:3", "25:00", "13 pm", "2:60"].map(parseTime)).toEqual(Array(6).fill(null));
  });

  it("reads the choice from the cookie", () => {
    expect(clockIn("a=1; thanal-time-format=24")).toBe("24");
    expect(clockIn("thanal-time-format=25")).toBeNull();
  });
});

describe("typed dates", () => {
  it("reads every month as the field writes it, in both languages", () => {
    for (const text of [english, malayalam]) {
      for (let month = 1; month <= 12; month++) {
        const date = `2026-${String(month).padStart(2, "0")}-09`;
        expect(parseDate(text, text.fieldDate(date))).toBe(date);
      }
    }
  });

  it("reads numbers day first, and refuses days that do not exist", () => {
    expect(parseDate(english, "3/2/2026")).toBe("2026-02-03");
    expect(parseDate(english, "7 Sep 2026")).toBe("2026-09-07");
    expect(["31/2/2026", "2026-02-30", "20 Dec", ""].map((d) => parseDate(english, d))).toEqual(
      Array(4).fill(null),
    );
  });
});

describe("the chosen language", () => {
  it("is read from the cookie, and anything else is ignored", () => {
    expect(languageIn("a=1; thanal-language=ml; b=2")).toBe("ml");
    expect(languageIn("thanal-language=fr")).toBeNull();
    expect(languageIn(undefined)).toBeNull();
  });

  it("follows the browser until one is chosen", () => {
    expect(preferredLocale("ml-IN,ml;q=0.9,en;q=0.8")).toBe("ml");
    expect(preferredLocale("en-GB,ml;q=0.5")).toBe("en");
    expect(preferredLocale("fr-FR, ml;q=0.3")).toBe("ml");
    expect(preferredLocale("de")).toBe("en");
    expect(preferredLocale(null)).toBe("en");
  });
});
