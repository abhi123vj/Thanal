// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Records } from "@/features/records/data/records";
import { type Episode, type EpisodeFields, newEpisode, startedAt } from "../domain/episode";
import { HomeScreen } from "./home-screen";

const data = vi.hoisted(() => ({
  createEpisode: vi.fn(),
  updateEpisode: vi.fn(),
  deleteEpisode: vi.fn(),
}));
vi.mock("../data/episodes", () => data);

let records: Records;
vi.mock("@/features/records/components/records-provider", () => ({ useRecords: () => records }));
vi.mock("@/features/account/components/theme-switch", () => ({ ThemeSwitch: () => null }));
vi.mock("@/features/insights/components/month-overview", () => ({ MonthOverview: () => null }));
vi.mock("@/features/history/components/month-preview", () => ({ MonthPreview: () => null }));
vi.mock("@/features/medications/components/dose-list", () => ({ DoseList: () => null }));
vi.mock("@/features/medications/components/dose-sheet", () => ({ DoseSheet: () => null }));
vi.mock("next/link", () => ({
  default: (props: React.ComponentProps<"a">) => <a {...props} />,
}));

// The slider measures itself, which jsdom cannot do.
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

const zone = "Asia/Kolkata";
const episode = (id: string, change: Partial<EpisodeFields> = {}): Episode => ({
  id,
  ...newEpisode(new Date(Date.now() - 3_600_000), zone),
  ...change,
});
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const lastChange = () => data.updateEpisode.mock.lastCall?.[2] as Partial<EpisodeFields>;

beforeEach(() => {
  localStorage.clear();
  for (const mock of Object.values(data)) mock.mockReset();
  data.createEpisode.mockReturnValue("new");
  records = {
    userId: "u", status: "ready", profile: null, episodes: [], medications: [], doses: [],
    customOptions: [], checkIns: [], pendingIds: new Set(), hasUnsynced: false, isComplete: true,
    failedCount: 0, unreadableCount: 0,
  };
});
afterEach(cleanup);

it("saves one episode for a double tap, before any question", () => {
  render(<HomeScreen />);
  const start = button("Start migraine");
  // In one batch, so nothing renders between the two taps.
  act(() => {
    start.click();
    start.click();
  });
  expect(data.createEpisode).toHaveBeenCalledTimes(1);
  expect(data.createEpisode.mock.lastCall?.[1]).toMatchObject({ status: "ongoing", painPeak: null });
  expect(screen.getByRole("dialog", { name: "Migraine" })).toBeTruthy();
});

it("does not say saved until the records include the episode", () => {
  const view = render(<HomeScreen />);
  fireEvent.click(button("Start migraine"));
  expect(screen.queryByText("Saved.")).toBeNull();
  records = { ...records, episodes: [episode("new")], pendingIds: new Set(["new"]) };
  view.rerender(<HomeScreen />);
  expect(screen.getByText("Saved on this device. Will sync.")).toBeTruthy();
  records = { ...records, pendingIds: new Set() };
  view.rerender(<HomeScreen />);
  expect(screen.getByText("Saved.")).toBeTruthy();
});

it("undo deletes the new episode, and start works again", () => {
  render(<HomeScreen />);
  fireEvent.click(button("Start migraine"));
  fireEvent.click(button("Undo"));
  expect(data.deleteEpisode).toHaveBeenCalledWith("u", "new", []);
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(button("Start migraine"));
  expect(data.createEpisode).toHaveBeenCalledTimes(2);
});

it("builds quick taps on each other before the records catch up", () => {
  render(<HomeScreen />);
  fireEvent.click(button("Start migraine"));
  fireEvent.click(button("Nausea"));
  fireEvent.click(button("Vomiting"));
  expect(lastChange()).toEqual({ symptomIds: ["nausea", "vomiting"] });
  fireEvent.click(button("7, severe"));
  expect(button("7, severe").getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(button("7, severe"));
  expect(lastChange()).toEqual({ painPeak: null });
});

it("keeps earlier starts relative to the first one, and refuses the future", () => {
  const stored = episode("a");
  records.episodes = [stored];
  render(<HomeScreen />);
  fireEvent.click(button("Update"));
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  fireEvent.click(button("Started earlier?"));
  fireEvent.click(button("30 min earlier"));
  fireEvent.click(button("2 h earlier"));
  const twoHours = new Date(stored.startAt.getTime() - 2 * 3_600_000);
  expect(lastChange()).toEqual(startedAt(twoHours, zone, "approximate"));

  fireEvent.click(button("Choose a time"));
  const calls = data.updateEpisode.mock.calls.length;
  fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2999-01-01" } });
  expect(screen.getByRole("alert").textContent).toMatch(/future/);
  expect(data.updateEpisode).toHaveBeenCalledTimes(calls);
});

it("ends with one tap, then corrects or reverses it", () => {
  records.episodes = [episode("a")];
  render(<HomeScreen />);
  fireEvent.click(button("It's over"));
  expect(lastChange()).toMatchObject({ status: "ended", endPrecision: "exact" });
  fireEvent.click(button("Ended earlier?"));
  // It started an hour ago, so ending two hours ago is not offered.
  expect(screen.queryByRole("button", { name: "2 h earlier" })).toBeNull();
  fireEvent.click(button("30 min earlier"));
  expect(lastChange()).toMatchObject({ endPrecision: "approximate" });
  fireEvent.click(button("Not sure when"));
  expect(lastChange()).toMatchObject({ status: "ended", endAt: null });
  fireEvent.click(button("Undo"));
  expect(lastChange()).toMatchObject({ status: "ongoing", endAt: null });
  expect(button("Update")).toBeTruthy();
});

it("asks about a long episode, and stays quiet for a day after Still going", () => {
  const long = startedAt(new Date(Date.now() - 73 * 3_600_000), zone);
  records.episodes = [episode("a", long)];
  const view = render(<HomeScreen />);
  expect(screen.getByText("Is this still going on?")).toBeTruthy();
  fireEvent.click(button("Still going"));
  expect(data.updateEpisode).not.toHaveBeenCalled();
  expect(Object.keys(localStorage)).toEqual(["thanal:still-going:a"]);
  view.unmount();
  render(<HomeScreen />);
  expect(screen.queryByText("Is this still going on?")).toBeNull();
  cleanup();
  localStorage.setItem("thanal:still-going:a", String(Date.now() - 1));
  render(<HomeScreen />);
  expect(screen.getByText("Is this still going on?")).toBeTruthy();
});

it("closes the sheet if the episode is deleted elsewhere, and can start again", () => {
  records.episodes = [episode("a")];
  const view = render(<HomeScreen />);
  fireEvent.click(button("Update"));
  records = { ...records, episodes: [] };
  view.rerender(<HomeScreen />);
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(button("Start migraine"));
  expect(data.createEpisode).toHaveBeenCalledTimes(1);
});

it("offers details for one episode at most, once a visit", () => {
  const ended = { status: "ended" as const };
  records.episodes = [episode("a", ended), episode("b", ended)];
  render(<HomeScreen />);
  const prompt = screen.getByRole("region", { name: /Add details/ });
  expect(within(prompt).getByRole("link").getAttribute("href")).toBe("/episodes/a");
  fireEvent.click(button("Don't ask for this one"));
  expect(lastChange()).toEqual({ detailsDismissed: true });
  expect(screen.queryByRole("region", { name: /Add details/ })).toBeNull();
});
