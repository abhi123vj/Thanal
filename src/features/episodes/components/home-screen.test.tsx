// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Records } from "@/features/records/data/records";
import { type Episode, type EpisodeFields, newEpisode, startedAt } from "../domain/episode";
import { HomeScreen } from "./home-screen";
import { SEND_AFTER_MS } from "./use-episode-edits";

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
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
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
/** After the pause that sends quick taps together (D-61). */
const lastChange = () => {
  act(() => vi.advanceTimersByTime(SEND_AFTER_MS));
  return data.updateEpisode.mock.lastCall?.[2] as Partial<EpisodeFields>;
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  localStorage.clear();
  for (const mock of [...Object.values(data), router.push, router.replace]) mock.mockReset();
  data.createEpisode.mockReturnValue("new");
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

it("saves one episode for a double tap, then opens its workspace", () => {
  render(<HomeScreen />);
  const start = button("Start migraine");
  // In one batch, so nothing renders between the two taps.
  act(() => {
    start.click();
    start.click();
  });
  expect(data.createEpisode).toHaveBeenCalledTimes(1);
  expect(data.createEpisode.mock.lastCall?.[1]).toMatchObject({ status: "ongoing", painPeak: null });
  expect(router.push).toHaveBeenCalledExactlyOnceWith("/track?id=new");
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("links an ongoing episode to its workspace", () => {
  records.episodes = [episode("a")];
  render(<HomeScreen />);
  expect(screen.getByRole("link", { name: "Update" }).getAttribute("href")).toBe("/track?id=a");
});

it("ends with one tap, then corrects or reverses it", () => {
  records.episodes = [episode("a")];
  render(<HomeScreen />);
  fireEvent.click(button("It's over"));
  expect(lastChange()).toMatchObject({ status: "ended", endPrecision: "exact" });
  expect(document.activeElement).toBe(screen.getByRole("heading", { name: "It has passed" }));
  expect(screen.getByText(/^Ended .*\. Lasted 1 h\.$/)).toBeTruthy();
  fireEvent.click(button("Ended earlier?"));
  // It started an hour ago, so ending two hours ago is not offered.
  expect(screen.queryByRole("button", { name: "2 h earlier" })).toBeNull();
  fireEvent.click(button("30 min earlier"));
  expect(lastChange()).toMatchObject({ endPrecision: "approximate" });
  fireEvent.click(button("Not sure when"));
  expect(lastChange()).toMatchObject({ status: "ended", endAt: null });
  expect(screen.queryByText(/Lasted/)).toBeNull();
  fireEvent.click(button("Undo"));
  expect(lastChange()).toMatchObject({ status: "ongoing", endAt: null });
  expect(screen.getByRole("link", { name: "Update" })).toBeTruthy();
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

it("does not guess the end of an episode left open for days", () => {
  records.episodes = [episode("a", startedAt(new Date(Date.now() - 80 * 3_600_000), zone))];
  render(<HomeScreen />);
  fireEvent.click(button("It's over"));
  expect(lastChange()).toMatchObject({ status: "ended", endAt: null });
  fireEvent.click(button("It ended just now"));
  expect(lastChange()).toMatchObject({ status: "ended", endPrecision: "exact" });
});

it("offers details for one episode at most, once a visit", () => {
  const ended = { status: "ended" as const };
  records.episodes = [episode("a", ended), episode("b", ended)];
  render(<HomeScreen />);
  const prompt = screen.getByRole("region", { name: /Add details/ });
  expect(within(prompt).getByRole("link").getAttribute("href")).toBe("/track?id=a");
  fireEvent.click(button("Don't ask for this one"));
  expect(lastChange()).toEqual({ detailsDismissed: true });
  expect(screen.queryByRole("region", { name: /Add details/ })).toBeNull();
});
