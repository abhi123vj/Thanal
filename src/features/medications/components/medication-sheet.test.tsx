// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { dose } from "@/features/insights/domain/fixtures";
import type { Medication } from "../domain/medication";
import { MedicationSheet } from "./medication-sheet";

const writes = vi.hoisted(() => ({
  correctDoses: vi.fn(), createMedication: vi.fn(), updateMedication: vi.fn(),
}));
vi.mock("../data/medications", () => writes);
const records = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock("@/features/records/components/records-provider", () => ({
  useRecords: () => records.current,
}));
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

const medication: Medication = {
  id: "m1", name: "Sumatriptan", category: "acute", usualDose: null, archived: false,
  startedOn: null, stoppedOn: null,
};
const logged = dose("1", ["2026-12-01", "10:00"]);
const other = dose("2", ["2026-12-01", "10:00"], { medicationId: "m2", medicationName: "Ibuprofen" });

beforeEach(() => {
  for (const mock of Object.values(writes)) mock.mockReset();
  records.current = { userId: "u", medications: [medication], doses: [logged, other] };
});
afterEach(cleanup);

const open = () =>
  render(<MedicationSheet open onOpenChange={() => {}} medication={medication} onDone={() => {}} />);
const rename = () =>
  fireEvent.change(screen.getByDisplayValue("Sumatriptan"), { target: { value: "Rizatriptan" } });

it("leaves logged doses alone unless asked", () => {
  open();
  expect(screen.queryByRole("checkbox", { name: /already logged/ })).toBeNull();
  rename();
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(writes.updateMedication).toHaveBeenCalledWith("u", medication, { name: "Rizatriptan" });
  expect(writes.correctDoses).not.toHaveBeenCalled();
});

it("corrects only this medication's doses when asked", () => {
  open();
  rename();
  fireEvent.click(screen.getByRole("checkbox", { name: "Also correct 1 dose already logged" }));
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(writes.correctDoses).toHaveBeenCalledWith(
    "u", [logged], expect.objectContaining({ name: "Rizatriptan", category: "acute" }),
  );
});
