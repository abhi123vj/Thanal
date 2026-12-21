// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NotesField } from "./notes-field";

const onSave = vi.fn();
const field = (value: string | null) => <NotesField value={value} onSave={onSave} />;
const box = () => screen.getByLabelText<HTMLTextAreaElement>("Notes");
const type = (value: string) => {
  fireEvent.focus(box());
  fireEvent.change(box(), { target: { value } });
};
const pause = () => act(() => vi.advanceTimersByTime(1000));

beforeEach(() => {
  vi.useFakeTimers();
  onSave.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("saves after a pause, once", () => {
  const view = render(field(null));
  type("Dark");
  expect(onSave).not.toHaveBeenCalled();
  type("Dark room");
  pause();
  view.rerender(field("Dark room"));
  fireEvent.blur(box());
  expect(onSave).toHaveBeenCalledExactlyOnceWith("Dark room");
});

it("saves on blur, on leaving, and when the page is hidden", () => {
  const view = render(field(null));
  type("one");
  fireEvent.blur(box());
  type("two");
  fireEvent(document, new Event("visibilitychange"));
  type("three");
  view.unmount();
  expect(onSave.mock.calls).toEqual([["one"], ["two"], ["three"]]);
});

it("stores cleared or blank text as not recorded", () => {
  render(field("old"));
  type("  ");
  pause();
  expect(onSave).toHaveBeenLastCalledWith(null);
  expect(box().value).toBe("  ");
});

it("keeps what is being typed when another device changes the text", () => {
  const view = render(field("old"));
  type("mine");
  view.rerender(field("theirs"));
  expect(box().value).toBe("mine");
  pause();
  view.rerender(field("mine"));
  // Saved, but still in the field.
  view.rerender(field("theirs"));
  expect(box().value).toBe("mine");
  fireEvent.blur(box());
  expect(box().value).toBe("theirs");
  expect(onSave).toHaveBeenCalledExactlyOnceWith("mine");
});

it("follows another device when nothing is being typed", () => {
  const view = render(field("old"));
  view.rerender(field("theirs"));
  expect(box().value).toBe("theirs");
});

it("counts near the limit, and keeps all the text on screen past it", () => {
  const view = render(field(null));
  type("a".repeat(1900));
  expect(screen.getByText("100 characters left")).toBeDefined();
  type("a".repeat(2003));
  fireEvent.blur(box());
  expect(onSave).toHaveBeenLastCalledWith("a".repeat(2000));
  view.rerender(field("a".repeat(2000)));
  expect(box().value).toHaveLength(2003);
  expect(screen.getByRole("alert").textContent).toContain("Remove 3");
});
