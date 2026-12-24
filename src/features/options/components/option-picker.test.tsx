// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { CustomOption } from "../domain/options";
import { OptionPicker } from "./option-picker";

const records = vi.hoisted(() => ({
  current: { episodes: [] as object[], customOptions: [] as object[], profile: null },
}));
vi.mock("@/features/records/components/records-provider", () => ({
  useRecords: () => records.current,
}));

const custom = (id: string, label: string): CustomOption => ({
  id, label, kind: "symptom", archived: false,
});
const picker = () => <OptionPicker kind="symptom" value={[]} onChange={vi.fn()} initialCount={99} />;
const names = () => screen.getAllByRole("button").map((b) => b.textContent);

beforeEach(() => {
  records.current = { episodes: [], customOptions: [], profile: null };
});
afterEach(cleanup);

it("offers an option that arrives after it opened, at the end", () => {
  const { rerender } = render(picker());
  const before = names();
  records.current = { ...records.current, customOptions: [custom("c1", "Ringing ears")] };
  rerender(picker());
  expect(names()).toEqual([...before, "Ringing ears"]);
});

it("does not move the options when their use changes while it is open", () => {
  records.current.customOptions = [custom("c1", "Ringing ears")];
  const { rerender } = render(picker());
  const before = names();
  const used = { symptomIds: ["c1"], triggerIds: [], reliefMethods: [] };
  records.current = { ...records.current, episodes: [used] };
  rerender(picker());
  expect(names()).toEqual(before);
});
