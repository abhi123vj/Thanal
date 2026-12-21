// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SyncStatus } from "./sync-status";
import { SETTLE_MS, SLOW_AFTER_MS } from "./use-sync";

const data = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const start = { outstanding: false, lastAcceptedAt: null as number | null, lastSyncedAt: null as number | null, failuresKept: true };
  const store = {
    status: start,
    start,
    set(change: Partial<typeof start>) {
      store.status = { ...store.status, ...change };
      listeners.forEach((l) => l());
    },
    watch(l: () => void) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
  return { store, retryFailures: vi.fn(), discardFailures: vi.fn(), isKeptOnDevice: vi.fn() };
});
vi.mock("../data/records", () => ({
  ...data,
  getWriteStatus: () => data.store.status,
  watchWriteStatus: data.store.watch,
  markUnsent: vi.fn(),
}));
let records = { hasUnsynced: false, isComplete: true, failedCount: 0, unreadableCount: 0 };
vi.mock("./records-provider", () => ({ useRecords: () => records }));
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

const online = vi.spyOn(navigator, "onLine", "get");
const label = () => screen.getByRole("button", { expanded: false }).textContent;
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const spoken = () => screen.getByRole("status").textContent;

beforeEach(() => {
  vi.useFakeTimers();
  online.mockReturnValue(true);
  data.store.status = data.store.start;
  data.isKeptOnDevice.mockResolvedValue(true);
  data.retryFailures.mockReset();
  records = { hasUnsynced: false, isComplete: true, failedCount: 0, unreadableCount: 0 };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("does not say synced on load until the server has confirmed the lists", () => {
  records.isComplete = false;
  const view = render(<SyncStatus />);
  wait(5000);
  expect(label()).toBe("Syncing…");
  records = { ...records, isComplete: true };
  view.rerender(<SyncStatus />);
  expect(label()).toBe("Syncing…");
  wait(SETTLE_MS);
  expect(label()).toBe("Synced");
});

it("stays on syncing through a run of changes, and says nothing aloud", () => {
  render(<SyncStatus />);
  wait(SETTLE_MS);
  for (let i = 0; i < 5; i++) {
    act(() => data.store.set({ outstanding: true }));
    expect(label()).toBe("Syncing…");
    wait(200);
    act(() => data.store.set({ outstanding: false, lastAcceptedAt: i }));
    expect(label()).toBe("Syncing…");
    wait(200);
  }
  wait(SETTLE_MS);
  expect(label()).toBe("Synced");
  expect(spoken()).toBe("");
});

it("waits for the connection when nothing is answered, but not while a queue moves", () => {
  render(<SyncStatus />);
  act(() => data.store.set({ outstanding: true }));
  wait(SLOW_AFTER_MS - 1);
  act(() => data.store.set({ lastAcceptedAt: 1 }));
  wait(SLOW_AFTER_MS - 1);
  expect(label()).toBe("Syncing…");
  wait(1);
  expect(label()).toBe("Waiting for connection");
  expect(spoken()).toBe("Waiting for connection");
  act(() => data.store.set({ outstanding: false, lastAcceptedAt: 2 }));
  wait(SETTLE_MS);
  expect(label()).toBe("Synced");
  expect(spoken()).toBe("All changes synced.");
});

it("says changes are kept offline only where the browser keeps them", async () => {
  online.mockReturnValue(false);
  data.store.status = { ...data.store.start, outstanding: true };
  render(<SyncStatus />);
  fireEvent.click(screen.getByRole("button"));
  await act(async () => {});
  expect(screen.getByText(/saved on this device/)).toBeTruthy();
  cleanup();
  data.isKeptOnDevice.mockResolvedValue(false);
  render(<SyncStatus />);
  fireEvent.click(screen.getByRole("button"));
  await act(async () => {});
  expect(screen.queryByText(/saved on this device/)).toBeNull();
  expect(screen.getByText(/Leave Thanal open/)).toBeTruthy();
});

it("offers another try for a refused change, and shows when it last synced", async () => {
  records.failedCount = 2;
  data.store.status = { ...data.store.start, lastSyncedAt: Date.now() };
  render(<SyncStatus />);
  expect(label()).toBe("Sync needs attention");
  fireEvent.click(screen.getByRole("button"));
  await act(async () => {});
  expect(screen.getByText("The server did not accept 2 changes.")).toBeTruthy();
  expect(screen.getByText(/^Last synced: \d{1,2}:\d\d/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(data.retryFailures).toHaveBeenCalledTimes(1);
});
