import type { Messages } from "@/lib/i18n";

/** What went wrong. Shown with t(`auth.problems.${problem}`, { min: MIN_PASSWORD }). */
export type AuthProblem = keyof Messages["auth"]["problems"];

export const errorCode = (error: unknown): string | undefined =>
  error instanceof Error && "code" in error ? String(error.code) : undefined;

/** What to tell the person, or null when they simply closed the window. */
export function signInMessage(code: string | undefined): AuthProblem | null {
  switch (code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
    case "auth/user-cancelled":
      return null;
    case "auth/popup-blocked":
      return "popupBlocked";
    case "auth/network-request-failed":
      return "noConnection";
    default:
      return "signInFailed";
  }
}


// The two below never say which part was wrong, or that an address has or has
// no account (SEC-6). Unknown codes get the same answer for that reason.

export function emailSignInMessage(code: string | undefined): AuthProblem {
  if (code === "auth/network-request-failed") return "noConnection";
  if (code === "auth/too-many-requests") return "tooMany";
  return "wrongSignIn";
}

export function signUpMessage(code: string | undefined): AuthProblem {
  if (code === "auth/network-request-failed") return "noConnection";
  return "signUpFailed";
}

/** For confirming who you are before deletion, when already signed in. */
export function confirmMessage(code: string | undefined): AuthProblem | null {
  switch (code) {
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "wrongPasswordKept";
    case "auth/user-mismatch":
      return "wrongGoogleKept";
    case "auth/too-many-requests":
      return "tooManyKept";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
    case "auth/user-cancelled":
    case "auth/popup-blocked":
    case "auth/network-request-failed":
      return signInMessage(code);
    default:
      return "failedKept";
  }
}

export const MIN_PASSWORD = 8;

/** Checked in the browser, before anything is sent. */
export const emailProblem = (email: string): AuthProblem | null =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? null : "email";
export const newPasswordProblem = (password: string): AuthProblem | null =>
  password.length >= MIN_PASSWORD ? null : "shortPassword";
