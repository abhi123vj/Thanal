import { expect, it } from "vitest";
import {
  confirmMessage,
  emailProblem,
  emailSignInMessage,
  newPasswordProblem,
  signInMessage,
  signUpMessage,
  type AuthProblem,
} from "./sign-in-error";
import { getText } from "@/lib/i18n";

/** What the person reads, in English. */
const say = (problem: AuthProblem | null) =>
  problem && getText("en").t(`auth.problems.${problem}`, { min: 8 });

it("says nothing when the person closes the window", () => {
  expect(signInMessage("auth/popup-closed-by-user")).toBeNull();
});

it("explains what to do for known problems", () => {
  expect(say(signInMessage("auth/popup-blocked"))).toContain("pop-ups");
  expect(say(signInMessage("auth/network-request-failed"))).toContain("connection");
});

it("never shows an internal code", () => {
  for (const code of ["auth/internal-error", undefined]) {
    expect(say(signInMessage(code))).toBe("Sign-in did not work. Try again.");
  }
});

it("gives one answer whether an account exists, is missing or has another password", () => {
  const signIn = ["auth/user-not-found", "auth/wrong-password", "auth/invalid-credential"];
  expect(new Set(signIn.map(emailSignInMessage)).size).toBe(1);
  expect(signUpMessage("auth/email-already-in-use")).toBe(signUpMessage("auth/internal-error"));
});

it("offers sign-in and a reset when sign-up fails, without confirming an account", () => {
  const message = say(signUpMessage("auth/email-already-in-use"));
  expect(message).toMatch(/sign in or reset/);
  expect(message).toContain("If you may have");
});

it("says that nothing was deleted when the password is wrong", () => {
  expect(say(confirmMessage("auth/invalid-credential"))).toContain("Nothing has been deleted");
  expect(confirmMessage("auth/popup-closed-by-user")).toBeNull();
});

it("checks the form before sending", () => {
  expect(emailProblem("ana@example.com")).toBeNull();
  expect(emailProblem("ana@example")).not.toBeNull();
  expect(newPasswordProblem("1234567")).not.toBeNull();
  expect(newPasswordProblem("12345678")).toBeNull();
});
