// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Sheet } from "@/components/ui/sheet";
import { newEpisode } from "@/features/episodes/domain/episode";
import type { Dose, Medication } from "../domain/medication";
import { DoseList } from "./dose-list";
import { DoseSheet } from "./dose-sheet";

const writes = vi.hoisted(() => ({
  createDose: vi.fn<(userId: string, fields: object) => string>(() => "new-dose"),
  createMedication: vi.fn((_: string, fields: object) => ({ id: "new-medication", ...fields })),
  updateDose: vi.fn(),
  deleteDose: vi.fn(),
  updateMedication: vi.fn(),
}));
vi.mock("../data/medications", () => writes);
// Every simulated tap is at the same point, so it would block the next one.
vi.mock("@/features/episodes/components/second-tap", () => ({ ignoreSecondTap: () => {} }));

const records = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock("@/features/records/components/records-provider", () => ({
  useRecords: () => records.current,
}));

const first: Medication = {
  id: "first",
  name: "First medication",
  category: "preventive",
  usualDose: "1 tablet",
  archived: false,
  startedOn: null,
  stoppedOn: null,
};
const second: Medication = { ...first, id: "second", name: "Second medication", usualDose: null };
const hidden: Medication = { ...first, id: "hidden", name: "Archived medication", archived: true };
const episode = { ...newEpisode(new Date(), "Asia/Kolkata"), id: "episode" };
const logged: Dose = {
  id: "dose",
  medicationId: "first",
  medicationName: "Old name",
  category: "acute",
  dose: "2 tablets",
  takenAt: new Date("2026-12-10T21:00:42Z"),
  takenPrecision: "exact",
  takenDate: "2026-12-11",
  timeZone: "Asia/Kolkata",
  episodeId: "episode",
  effect: "some",
  notes: "A note",
  sideEffects: null,
};

beforeEach(() => {
  records.current = {
    userId: "user",
    medications: [first, hidden, second],
    doses: [],
    episodes: [episode],
    pendingIds: new Set(),
  };
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function Opener(props: { episodeId?: string; dose?: Dose }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      <DoseSheet open={open} onOpenChange={setOpen} {...props} />
    </>
  );
}
const click = (name: string | RegExp) => userEvent.click(screen.getByRole("button", { name }));
const lastDose = () => writes.createDose.mock.lastCall?.[1];

describe("a new dose", () => {
  it("takes three taps, copies the medication and says it was logged", async () => {
    render(<Opener />);
    await click("Open");
    await click("First medication");
    await click("Save");
    expect(writes.createDose).toHaveBeenCalledOnce();
    expect(lastDose()).toMatchObject({
      medicationId: "first",
      medicationName: "First medication",
      category: "preventive",
      dose: "1 tablet",
      takenPrecision: "exact",
      episodeId: null,
      effect: null,
      notes: null,
    });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("status").textContent).toMatch(/^First medication logged, .+\.$/);
  });

  it("logs one dose for a double tap", async () => {
    // A parent that is slow to close it.
    render(<DoseSheet open onOpenChange={() => {}} />);
    await click("First medication");
    const save = screen.getByRole("button", { name: "Save" });
    fireEvent.click(save);
    fireEvent.click(save);
    expect(writes.createDose).toHaveBeenCalledOnce();
  });

  it("asks for a medication and hides archived ones", async () => {
    render(<Opener />);
    await click("Open");
    expect(screen.queryByText("Archived medication")).toBeNull();
    await click("Save");
    expect(screen.getByRole("alert").textContent).toBe("Choose a medication.");
    expect(writes.createDose).not.toHaveBeenCalled();
  });

  it("follows the chosen medication's usual dose until one is typed", async () => {
    render(<Opener />);
    await click("Open");
    const dose = screen.getByLabelText<HTMLInputElement>("Dose");
    await click("First medication");
    expect(dose.value).toBe("1 tablet");
    await click("Second medication");
    expect(dose.value).toBe("");
    await userEvent.type(dose, "half");
    await click("First medication");
    expect(dose.value).toBe("half");
  });

  it("links the given episode, and the link can be removed", async () => {
    render(<Opener episodeId="episode" />);
    await click("Open");
    await click("First medication");
    await click("Save");
    expect(lastDose()).toMatchObject({ episodeId: "episode" });
    await click("Open");
    await click("First medication");
    await click("Remove episode link");
    await click("Save");
    expect(lastDose()).toMatchObject({ episodeId: null });
  });

  it("does not link an episode that was undone", async () => {
    render(<Opener episodeId="gone" />);
    await click("Open");
    await click("First medication");
    await click("Save");
    expect(lastDose()).toMatchObject({ episodeId: null });
  });

  it("creates a typed medication, for attacks unless changed", async () => {
    records.current = { ...records.current, medications: [] };
    render(<Opener />);
    await click("Open");
    await userEvent.type(screen.getByLabelText("Name"), " Typed ");
    await userEvent.type(screen.getByLabelText("Dose"), "5 ml");
    await click("Save");
    expect(writes.createMedication).toHaveBeenCalledWith("user", {
      name: " Typed ",
      category: "acute",
      usualDose: "5 ml",
      archived: false,
      startedOn: null,
      stoppedOn: null,
    });
    expect(lastDose()).toMatchObject({ medicationId: "new-medication", dose: "5 ml" });
  });

  it("accepts an approximate time, a date alone, and no future time", async () => {
    render(<Opener />);
    await click("Open");
    await click("First medication");
    await click("Another time");
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2999-01-01" } });
    await click("Save");
    expect(screen.getByText("This is in the future.")).toBeTruthy();
    expect(writes.createDose).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-01-02" } });
    fireEvent.change(screen.getByLabelText("Time"), { target: { value: "09:30" } });
    await click("Approximate");
    await click("Save");
    expect(lastDose()).toMatchObject({ takenDate: "2026-01-02", takenPrecision: "approximate" });

    await click("Open");
    await click("First medication");
    await click("Another time");
    fireEvent.change(screen.getByLabelText("Time"), { target: { value: "" } });
    await click("Save");
    expect(lastDose()).toMatchObject({ takenPrecision: "dateOnly" });
  });

  it("closes from its button without saving", async () => {
    render(<Opener />);
    await click("Open");
    await click("First medication");
    await click("Close");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(writes.createDose).not.toHaveBeenCalled();
  });

  it("starts afresh each time it opens", async () => {
    render(<Opener />);
    await click("Open");
    await click("First medication");
    await userEvent.keyboard("{Escape}");
    await click("Open");
    expect(
      screen.getByRole("button", { name: "First medication" }).getAttribute("aria-pressed"),
    ).toBe("false");
    expect(screen.getByLabelText<HTMLInputElement>("Dose").value).toBe("");
  });
});

describe("editing", () => {
  it("writes nothing when nothing changed", async () => {
    render(<Opener dose={logged} />);
    await click("Open");
    await click("Save");
    expect(writes.updateDose).not.toHaveBeenCalled();
  });

  it("sends only what changed, keeping the name, instant and zone", async () => {
    render(<Opener dose={logged} />);
    await click("Open");
    // 02:30 on the 11th in Kolkata, whatever zone this device is in.
    expect(screen.getByLabelText<HTMLInputElement>("Date").value).toBe("11 Dec 2026");
    expect(screen.getByLabelText<HTMLInputElement>("Time").value).toBe("2:30\u00a0AM");
    await click("A little"); // Tapping the selected answer clears it.
    await userEvent.clear(screen.getByLabelText("Notes"));
    await click("Save");
    expect(writes.updateDose).toHaveBeenCalledWith("user", logged, { effect: null, notes: null });
  });

  it("reads a new time in the dose's own zone", async () => {
    render(<Opener dose={logged} />);
    await click("Open");
    fireEvent.change(screen.getByLabelText("Time"), { target: { value: "03:00" } });
    await click("Save");
    expect(writes.updateDose).toHaveBeenCalledWith("user", logged, {
      takenAt: new Date("2026-12-10T21:30:00Z"),
    });
  });

  it("copies the name and category of a different medication", async () => {
    render(<Opener dose={logged} />);
    await click("Open");
    await click("Change medication");
    expect(screen.queryByRole("button", { name: "First medication" })).toBeNull();
    await click("Second medication");
    await click("Save");
    expect(writes.updateDose).toHaveBeenCalledWith("user", logged, {
      medicationId: "second",
      medicationName: "Second medication",
      category: "preventive",
    });
  });

  it("names the dose before deleting it", async () => {
    render(<Opener dose={logged} />);
    await click("Open");
    await click("Delete dose");
    const dialog = screen.getByRole("alertdialog", {
      name: "Delete this dose of Old name, 11 December 2026, 2:30\u00a0AM?",
    });
    expect(writes.deleteDose).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(writes.deleteDose).toHaveBeenCalledWith("user", "dose");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

it("closes alone over another sheet, and returns focus to it", async () => {
  function Both() {
    const [outer, setOuter] = useState(true);
    return (
      <Sheet open={outer} onOpenChange={setOuter} title="Outer">
        <Opener />
      </Sheet>
    );
  }
  render(<Both />);
  await click("Open");
  expect(screen.getByRole("dialog", { name: "Log medication" })).toBeTruthy();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog", { name: "Log medication" })).toBeNull();
  expect(screen.getByRole("dialog", { name: "Outer" })).toBeTruthy();
  await vi.waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Open" })),
  );
});

it("answers on a row without opening it", async () => {
  const unanswered = { ...logged, effect: null };
  const { rerender } = render(<DoseList doses={[unanswered]} />);
  await click("Yes");
  expect(writes.updateDose).toHaveBeenCalledWith("user", unanswered, { effect: "good" });
  expect(screen.queryByRole("dialog")).toBeNull();
  rerender(<DoseList doses={[{ ...logged, effect: "good" }]} />);
  expect(screen.queryByRole("group")).toBeNull();
  expect(screen.getByRole("button", { name: /Old name.*Did it help\? Yes/ })).toBeTruthy();
});
