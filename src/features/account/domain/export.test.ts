import { expect, it } from "vitest";
import { toPlain } from "./export";

it("writes dates as ISO strings, however deep", () => {
  const date = new Date("2026-12-20T16:30:00Z");
  const stored = { toDate: () => date };
  expect(toPlain({ a: stored, b: [date], c: { d: stored } })).toEqual({
    a: "2026-12-20T16:30:00.000Z",
    b: ["2026-12-20T16:30:00.000Z"],
    c: { d: "2026-12-20T16:30:00.000Z" },
  });
});

it("keeps unknown fields, and null, zero and empty text apart", () => {
  const record = { future: { x: 1 }, painPeak: 0, notes: null, other: "", list: [] };
  expect(toPlain(record)).toEqual(record);
});
