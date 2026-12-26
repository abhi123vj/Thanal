// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getWriteStatus, type Records } from "@/features/records/data/records";
import { endedAt, type Episode, type EpisodeFields, newEpisode } from "../domain/episode";
import { rememberStart } from "./just-started";
import { SEND_AFTER_MS } from "./use-episode-edits";
import { TrackScreen } from "./track-screen";

const data = vi.hoisted(() => ({
  createEpisode: vi.fn(),
  updateEpisode: vi.fn(),
  deleteEpisode: vi.fn(),
}));
vi.mock("../data/episodes", () => data);
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("next/link", () => ({
  default: (props: React.ComponentProps<"a">) => <a {...props} />,
}));

let records: Records;
vi.mock("@/features/records/components/records-provider", () => ({ useRecords: () => records }));
vi.mock("@/features/medications/components/dose-sheet", () => ({ DoseSheet: () => null }));
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

const zone = "Asia/Kolkata";
const episode = (id: string, change: Partial<EpisodeFields> = {}): Episode => ({
  id,
  ...newEpisode(new Date(Date.now() - 3_600_000), zone),
  ...change,
});
const button = (name: string | RegExp) => screen.getByRole("button", { name });
/** After the pause that sends quick taps together (D-61). */
const lastChange = () => {
  act(() => vi.advanceTimersByTime(SEND_AFTER_MS));
  return data.updateEpisode.mock.lastCall?.[2] as Partial<EpisodeFields>;
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  sessionStorage.clear();
  for (const mock of [...Object.values(data), router.push, router.replace]) mock.mockReset();
  records = {
    userId: "u", status: "ready", profile: null, episodes: [], medications: [], doses: [],
    customOptions: [], checkIns: [], pendingIds: new Set(), hasUnsynced: false, isComplete: true,
    failedCount: 0, unreadableCount: 0,
  };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("opens at once for a new episode, and leaves the sync state to the indicator", () => {
  rememberStart(episode("new"));
  const view = render(<TrackScreen id="new" />);
  expect(screen.getByText(/^Tracking started/)).toBeTruthy();
  records = { ...records, episodes: [episode("new")], pendingIds: new Set(["new"]) };
  view.rerender(<TrackScreen id="new" />);
  expect(screen.queryByText(/saved/i)).toBeNull();
});

it("undo deletes the new episode and goes home", () => {
  rememberStart(episode("new"));
  render(<TrackScreen id="new" />);
  fireEvent.click(button("Undo"));
  expect(data.deleteEpisode).toHaveBeenCalledWith("u", "new", []);
  expect(router.replace).toHaveBeenCalledWith("/home");
});

it("builds quick taps into one update before the records catch up", () => {
  records.episodes = [episode("a")];
  render(<TrackScreen id="a" />);
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  fireEvent.click(button("7, severe"));
  fireEvent.click(button("8, severe"));
  const change = lastChange();
  expect(change.updates).toHaveLength(1);
  expect(change.updates?.[0]).toMatchObject({ pain: 8 });
  expect(change.painPeak).toBe(8);
  // The same number again clears it, and the empty update goes.
  fireEvent.click(button("8, severe"));
  expect(lastChange()).toMatchObject({ updates: [], painPeak: null });
});

it("adds a new update rather than changing an earlier one", () => {
  const earlier = {
    id: "old", at: new Date(Date.now() - 30 * 60_000), pain: 5,
    symptomIds: [], painLocationIds: [], note: null,
  };
  records.episodes = [episode("a", { updates: [earlier], painPeak: 5 })];
  render(<TrackScreen id="a" />);
  expect(screen.getByText(/^Last noted: 5, moderate/)).toBeTruthy();
  fireEvent.click(button("3, mild"));
  const change = lastChange();
  expect(change.updates?.[0]).toBe(earlier);
  expect(change.updates?.[1]).toMatchObject({ pain: 3 });
  expect(change.painPeak).toBe(5);
});

it("ends with one tap, and the review can undo it", () => {
  records.episodes = [episode("a")];
  render(<TrackScreen id="a" />);
  fireEvent.click(button("It's over"));
  expect(lastChange()).toMatchObject({ status: "ended", endPrecision: "exact" });
  expect(screen.getByRole("heading", { name: "Review" })).toBeTruthy();
  fireEvent.click(button("Undo"));
  expect(lastChange()).toMatchObject({ status: "ongoing", endAt: null });
});

it("asks how it went, and refuses a worst pain below one noted", () => {
  const update = {
    id: "old", at: new Date(Date.now() - 30 * 60_000), pain: 9,
    symptomIds: [], painLocationIds: [], note: null,
  };
  records.episodes = [episode("a", { ...endedAt(new Date(), zone), updates: [update], painPeak: 9 })];
  render(<TrackScreen id="a" />);
  fireEvent.click(button("4, moderate"));
  expect(screen.getByText(/^You noted 9 at/)).toBeTruthy();
  expect(data.updateEpisode).not.toHaveBeenCalled();
  fireEvent.click(button("10, severe"));
  expect(screen.queryByText(/^You noted 9 at/)).toBeNull();
  expect(lastChange()).toEqual({ painPeak: 10 });
  fireEvent.click(button("Stayed in bed"));
  expect(lastChange()).toEqual({ impact: "in_bed" });
});

it("says so when the episode was deleted elsewhere", () => {
  records.episodes = [episode("a")];
  const view = render(<TrackScreen id="a" />);
  records = { ...records, episodes: [] };
  view.rerender(<TrackScreen id="a" />);
  expect(screen.getByText("Episode not found")).toBeTruthy();
});

it("sends quick taps as one write, after a pause, and counts them as unsynced meanwhile", () => {
  records.episodes = [episode("a")];
  render(<TrackScreen id="a" />);
  fireEvent.click(button("7, severe"));
  fireEvent.click(button("8, severe"));
  expect(data.updateEpisode).not.toHaveBeenCalled();
  expect(getWriteStatus().outstanding).toBe(true);
  act(() => vi.advanceTimersByTime(SEND_AFTER_MS));
  expect(data.updateEpisode).toHaveBeenCalledTimes(1);
  expect(lastChange().updates?.[0]).toMatchObject({ pain: 8 });
});

it("sends what is waiting at once when the page is left", () => {
  records.episodes = [episode("a")];
  render(<TrackScreen id="a" />);
  fireEvent.click(button("5, moderate"));
  window.dispatchEvent(new Event("pagehide"));
  expect(data.updateEpisode).toHaveBeenCalledTimes(1);
  act(() => vi.advanceTimersByTime(SEND_AFTER_MS));
  expect(data.updateEpisode).toHaveBeenCalledTimes(1);
});

it("never sends waiting changes to an episode that Undo deleted", () => {
  rememberStart(episode("new"));
  render(<TrackScreen id="new" />);
  fireEvent.click(button("Not a migraine?"));
  fireEvent.click(button("Headache"));
  fireEvent.click(button("Undo"));
  act(() => vi.advanceTimersByTime(SEND_AFTER_MS));
  expect(data.deleteEpisode).toHaveBeenCalled();
  expect(data.updateEpisode).not.toHaveBeenCalled();
});

it("asks about signs before it began only once it is over, and keeps no apart from unanswered", () => {
  records.episodes = [episode("a")];
  const view = render(<TrackScreen id="a" />);
  expect(screen.queryByText(/^Did you notice any signs/)).toBeNull();
  records = { ...records, episodes: [episode("a", endedAt(new Date(), zone))] };
  view.rerender(<TrackScreen id="a" />);
  const answers = within(
    screen.getByRole("group", { name: "Did you notice any signs before it began?" }),
  );
  expect(screen.queryByRole("group", { name: "Signs noticed" })).toBeNull();
  fireEvent.click(answers.getByRole("button", { name: "Yes" }));
  fireEvent.click(button("Yawning a lot"));
  fireEvent.click(button("1 to 6 hours before"));
  expect(lastChange()).toEqual({
    warning: { present: "yes", signIds: ["yawning"], lead: "1h_to_6h" },
  });
  fireEvent.click(answers.getByRole("button", { name: "No" }));
  expect(lastChange()).toEqual({ warning: { present: "no", signIds: [], lead: null } });
  fireEvent.click(answers.getByRole("button", { name: "No" }));
  expect(lastChange()).toEqual({ warning: null });
});
