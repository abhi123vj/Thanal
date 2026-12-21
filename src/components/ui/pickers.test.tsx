// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DateField } from "./date-field";
import { TimeField } from "./time-field";

const onChange = vi.fn();
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>("button", { name });
afterEach(() => {
  cleanup();
  onChange.mockReset();
});

it("chooses a day, and not one after the last", () => {
  render(<DateField id="d" value="2026-12-10" max="2026-12-20" onChange={onChange} />);
  fireEvent.click(screen.getByRole("textbox"));
  expect(document.activeElement).toBe(button("10 December 2026"));
  expect(button("10 December 2026").getAttribute("aria-pressed")).toBe("true");
  expect(button("21 December 2026").disabled).toBe(true);
  expect(button("Next month").disabled).toBe(true);
  fireEvent.keyDown(button("10 December 2026"), { key: "ArrowDown" });
  expect(document.activeElement).toBe(button("17 December 2026"));
  fireEvent.click(button("17 December 2026"));
  expect(onChange).toHaveBeenCalledExactlyOnceWith("2026-12-17", false);
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("reaches another year in a few taps", () => {
  render(<DateField id="d" value="2026-12-31" max="2026-12-31" onChange={onChange} />);
  fireEvent.click(screen.getByRole("textbox"));
  fireEvent.click(button("Choose a month: December 2026"));
  fireEvent.click(button("Previous year"));
  fireEvent.click(button("February 2025"));
  fireEvent.click(button("28 February 2025"));
  expect(onChange).toHaveBeenCalledExactlyOnceWith("2025-02-28", false);
});

it("chooses a time to the minute, saved only when used", () => {
  render(<TimeField id="t" value="14:30" onChange={onChange} />);
  fireEvent.click(screen.getByRole("textbox"));
  fireEvent.click(button("AM"));
  fireEvent.click(button("12"));
  fireEvent.click(button("05"));
  fireEvent.click(button("One minute earlier"));
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.click(button("Use this time"));
  expect(onChange).toHaveBeenCalledExactlyOnceWith("00:04", false);
});

it("says when typing is not finished", () => {
  render(<TimeField id="t" value="" onChange={onChange} />);
  const type = (value: string) => fireEvent.change(screen.getByRole("textbox"), { target: { value } });
  type("2:3");
  expect(onChange).toHaveBeenLastCalledWith("", true);
  type("2:30 pm");
  expect(onChange).toHaveBeenLastCalledWith("14:30", false);
});
