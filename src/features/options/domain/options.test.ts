import { expect, it } from "vitest";
import { BUILT_IN, optionChoices, optionLabel, OPTION_KINDS } from "./options";
import { getText } from "@/lib/i18n";

const en = getText("en");

const custom = [
  { id: "t1", kind: "trigger" as const, label: "Late night", archived: false },
  { id: "t2", kind: "trigger" as const, label: "Old one", archived: true },
  { id: "s1", kind: "symptom" as const, label: "Late night", archived: false },
];

it("keeps built-in keys unique across every kind, since one hidden list holds them", () => {
  const ids = OPTION_KINDS.flatMap((kind) => BUILT_IN[kind]);
  expect(new Set(ids).size).toBe(ids.length);
});

it("offers one kind only, most used first, without archived or hidden ones", () => {
  const uses = [["t1"], ["t1", "stress"], ["caffeine_change"]];
  const choices = optionChoices("trigger", uses, custom, ["weather_change"]);
  expect(choices.slice(0, 3)).toEqual(["t1", "stress", "caffeine_change"]);
  expect(choices).not.toContain("t2");
  expect(choices).not.toContain("s1");
  expect(choices).not.toContain("weather_change");
});

it("labels archived options, and never borrows another kind's label", () => {
  expect(optionLabel(en, "trigger", "t2", custom)).toBe("Old one");
  expect(optionLabel(en, "trigger", "s1", custom)).toBe("Unknown trigger");
  expect(optionLabel(en, "relief", "dark_room", custom)).toBe("Dark room");
});
