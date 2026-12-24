// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SeverityPicker } from "./severity-picker";

// The slider measures itself, which jsdom cannot do.
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
HTMLElement.prototype.setPointerCapture = () => undefined;
HTMLElement.prototype.releasePointerCapture = () => undefined;
HTMLElement.prototype.hasPointerCapture = () => true;
HTMLElement.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 100, 48);

afterEach(cleanup);
const slider = () => screen.getByRole("slider", { name: "Pain level" });
const track = () => document.querySelector('[data-slot="slider"]')!;
const spoken = () => slider().getAttribute("aria-valuetext");
const pressed = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-pressed");

it("says not recorded rather than 0, and tells no pain apart from it", () => {
  const { rerender } = render(<SeverityPicker value={null} onChange={vi.fn()} />);
  expect(spoken()).toBe("Not recorded");
  expect(pressed("No pain")).toBe("false");
  rerender(<SeverityPicker value={0} onChange={vi.fn()} />);
  expect(spoken()).toBe("No pain");
  expect(pressed("No pain")).toBe("true");
});

it("shows the value while sliding, and saves once when let go", () => {
  const onChange = vi.fn();
  render(<SeverityPicker value={null} onChange={onChange} />);
  fireEvent.pointerDown(track(), { clientX: 30, pointerId: 1 });
  fireEvent.pointerMove(track(), { clientX: 70, pointerId: 1 });
  expect(spoken()).toBe("7, severe");
  expect(pressed("7, severe")).toBe("true");
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.pointerUp(track(), { clientX: 70, pointerId: 1 });
  expect(onChange.mock.calls).toEqual([[7]]);
});

it("changes nothing when the touch turns into a scroll", () => {
  const onChange = vi.fn();
  render(<SeverityPicker value={4} onChange={onChange} />);
  fireEvent.pointerDown(track(), { clientX: 90, pointerId: 1 });
  fireEvent.pointerCancel(track(), { pointerId: 1 });
  expect(spoken()).toBe("4, moderate");
  expect(onChange).not.toHaveBeenCalled();
});

it("moves one step at a time by keyboard", () => {
  const onChange = vi.fn();
  render(<SeverityPicker value={4} onChange={onChange} />);
  fireEvent.keyDown(slider(), { key: "ArrowRight" });
  expect(onChange.mock.calls).toEqual([[5]]);
});
