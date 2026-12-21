import { expect, it } from "vitest";
import { BUILT_IN, optionChoices, optionLabel, OPTION_KINDS } from "./options";

const custom = [
  { id: "t1", kind: "trigger" as const, label: "Late night", archived: false },
  { id: "t2", kind: "trigger" as const, label: "Old one", archived: true },
  { id: "s1", kind: "symptom" as const, label: "Late night", archived: false },
];

it("keeps built-in keys unique across every kind, since one hidden list holds them", () => {
  const ids = OPTION_KINDS.flatMap((kind) => BUILT_IN[kind].map((o) => o.id));
  expect(new Set(ids).size).toBe(ids.length);
});

it("offers one kind only, most used first, without archived or hidden ones", () => {
  const uses = [["t1"], ["t1", "stress"], ["caffeine_change"]];
  const choices = optionChoices("trigger", uses, custom, ["weather_change"]);
  expect(choices.slice(0, 3).map((o) => o.id)).toEqual(["t1", "stress", "caffeine_change"]);
  expect(choices.map((o) => o.id)).not.toContain("t2");
  expect(choices.map((o) => o.id)).not.toContain("s1");
  expect(choices.map((o) => o.id)).not.toContain("weather_change");
});

it("labels archived options, and never borrows another kind's label", () => {
  expect(optionLabel("trigger", "t2", custom)).toBe("Old one");
  expect(optionLabel("trigger", "s1", custom)).toBe("Unknown trigger");
  expect(optionLabel("relief", "dark_room", custom)).toBe("Dark room");
});
