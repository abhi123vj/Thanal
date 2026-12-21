import { expect, it } from "vitest";
import { signInMessage } from "./sign-in-error";

it("says nothing when the person closes the window", () => {
  expect(signInMessage("auth/popup-closed-by-user")).toBeNull();
});

it("explains what to do for known problems", () => {
  expect(signInMessage("auth/popup-blocked")).toContain("pop-ups");
  expect(signInMessage("auth/network-request-failed")).toContain("connection");
});

it("never shows an internal code", () => {
  for (const code of ["auth/internal-error", undefined]) {
    expect(signInMessage(code)).toBe("Sign-in did not work. Try again.");
  }
});
