import { expect, it } from "vitest";
import { findSameName } from "./symptom-names";

const ears = { id: "a", kind: "symptom" as const, label: "Ringing ears", archived: true };

it("finds a name ignoring case and spacing", () => {
  expect(findSameName("  ringing  EARS ", [ears])).toEqual({ kind: "custom", option: ears });
  expect(findSameName("NAUSEA", [])).toMatchObject({ kind: "builtIn", id: "nausea" });
  expect(findSameName("Ringing", [ears])).toBeNull();
});

it("lets a symptom keep its own name", () => {
  expect(findSameName("ringing ears", [ears], "a")).toBeNull();
});

it("prefers the one in use", () => {
  const active = { ...ears, id: "b", archived: false };
  expect(findSameName("Ringing ears", [ears, active])).toEqual({ kind: "custom", option: active });
});

const custom = [
  { id: "t1", kind: "trigger" as const, label: "Late night", archived: false },
  { id: "s1", kind: "symptom" as const, label: "Late night", archived: false },
];

it("compares names within one kind", () => {
  expect(findSameName("late NIGHT", custom, undefined, "trigger")).toMatchObject({
    kind: "custom",
    option: { id: "t1" },
  });
  expect(findSameName("stress", custom, undefined, "trigger")).toMatchObject({ kind: "builtIn" });
  expect(findSameName("Stress", custom, undefined, "symptom")).toBeNull();
});
