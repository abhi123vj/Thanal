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
