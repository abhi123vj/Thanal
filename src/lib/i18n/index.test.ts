import { describe, expect, it } from "vitest";
import { getText } from ".";
import { languageIn, preferredLocale } from "./language";
import en from "./messages/en.json";
import ml from "./messages/ml.json";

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
