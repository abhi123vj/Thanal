// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { endedOn, type Episode, newEpisode, startedOn } from "../domain/episode";
import { TimeEditor } from "./time-editor";

const ZONE = "Asia/Kolkata";
const onSave = vi.fn();
const episode: Episode = {
  id: "1",
  ...newEpisode(new Date("2026-12-20T16:30:41Z"), ZONE),
};
const editor = (value: Episode = episode) => <TimeEditor episode={value} onSave={onSave} />;
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const pause = () => act(() => vi.advanceTimersByTime(1000));

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-21T09:00:00Z") });
  onSave.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("shows the stored values and saves nothing by itself", () => {
  const view = render(editor());
  expect(screen.getByLabelText<HTMLInputElement>("Start date").value).toBe("20 Dec 2026");
  expect(screen.getByLabelText<HTMLInputElement>("Start time").value).toBe("10:00\u00a0PM");
  expect(screen.getByLabelText<HTMLInputElement>("Still ongoing").checked).toBe(true);
  fireEvent.blur(screen.getByLabelText("Start time"));
  view.unmount();
  expect(onSave).not.toHaveBeenCalled();
});

it("saves start and end together, once the end is complete", () => {
  render(editor());
  fireEvent.click(screen.getByLabelText("Ended at a time"));
  pause();
  expect(onSave).not.toHaveBeenCalled();
  expect(screen.queryByRole("alert")).toBeNull();

  type("End time", "02:30");
  pause();
  expect(onSave).not.toHaveBeenCalled();
  expect(screen.getByLabelText("End time").getAttribute("aria-invalid")).toBe("true");
  expect(screen.getByRole("alert").textContent).toContain("before the start");

  type("End date", "2026-12-21");
  pause();
  expect(onSave).toHaveBeenCalledExactlyOnceWith({
    startAt: episode.startAt, startPrecision: "exact", startDate: "2026-12-20",
    status: "ended", endAt: new Date("2026-12-20T21:00:00Z"), endPrecision: "exact", endDate: "2026-12-21",
  });
  expect(screen.queryByRole("alert")).toBeNull();
});

it("ends without knowing when, and can go back to ongoing", () => {
  const view = render(editor());
  fireEvent.click(screen.getByLabelText("Ended, not sure when"));
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ status: "ended", endDate: null }));
  view.rerender(editor({ ...episode, ...onSave.mock.lastCall![0] }));
  fireEvent.click(screen.getByLabelText("Still ongoing"));
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ status: "ongoing" }));
});

it("marks a time approximate, and clears it to a date", () => {
  render(editor());
  click("Approximate");
  expect(onSave).toHaveBeenLastCalledWith(
    expect.objectContaining({ startAt: episode.startAt, startPrecision: "approximate" }),
  );
  click("Clear start time");
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ startPrecision: "dateOnly" }));
});

it("refuses the future beside the field, and accepts leaving the field as finished", () => {
  render(editor());
  type("Start date", "2026-12-22");
  fireEvent.blur(screen.getByLabelText("Start date"));
  expect(screen.getByRole("alert").textContent).toContain("future");
  expect(onSave).not.toHaveBeenCalled();
});

it("asks before saving more than 72 hours", () => {
  render(editor({ ...episode, ...endedOn("2026-12-20", "23:00", ZONE) }));
  type("Start date", "2026-12-02");
  pause();
  expect(onSave).not.toHaveBeenCalled();
  click("Yes, save it");
  expect(onSave).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ startDate: "2026-12-02" }));
});

it("does not ask again about a length already confirmed", () => {
  render(editor({ ...episode, ...startedOn("2026-12-02", "22:00", ZONE), ...endedOn("2026-12-20", null, ZONE) }));
  click("Approximate");
  expect(onSave).toHaveBeenCalledOnce();
});

it("saves a finished change when closed before the pause", () => {
  const view = render(editor());
  type("Start time", "21:00");
  view.unmount();
  expect(onSave).toHaveBeenCalledOnce();
});

it("follows another device, except while editing", () => {
  const view = render(editor());
  const remote = { ...episode, ...startedOn("2026-12-19", "08:00", ZONE) };
  type("Start time", "21:00");
  view.rerender(editor(remote));
  expect(screen.getByLabelText<HTMLInputElement>("Start time").value).toBe("21:00");
  cleanup();
  const other = render(editor());
  other.rerender(editor(remote));
  expect(screen.getByLabelText<HTMLInputElement>("Start time").value).toBe("8:00\u00a0AM");
});

it("names the zone when it differs from the device's", () => {
  render(editor({ ...episode, ...startedOn("2026-12-20", "10:00", "Pacific/Pago_Pago"), timeZone: "Pacific/Pago_Pago" }));
  expect(screen.getByText(/Pacific\/Pago Pago/)).toBeDefined();
});
