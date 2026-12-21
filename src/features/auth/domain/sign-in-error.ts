export const errorCode = (error: unknown): string | undefined =>
  error instanceof Error && "code" in error ? String(error.code) : undefined;

/** What to tell the person, or null when they simply closed the window. */
export function signInMessage(code: string | undefined): string | null {
  switch (code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
    case "auth/user-cancelled":
      return null;
    case "auth/popup-blocked":
      return "Your browser blocked the Google window. Allow pop-ups for this site, then try again.";
    case "auth/network-request-failed":
      return "No connection. Check your internet, then try again.";
    default:
      return "Sign-in did not work. Try again.";
  }
}

const NO_CONNECTION = "No connection. Check your internet, then try again.";
const TOO_MANY = "Too many attempts. Wait a few minutes, then try again.";

// The two below never say which part was wrong, or that an address has or has
// no account (SEC-6). Unknown codes get the same answer for that reason.

export function emailSignInMessage(code: string | undefined): string {
  if (code === "auth/network-request-failed") return NO_CONNECTION;
  if (code === "auth/too-many-requests") return TOO_MANY;
  return "That email and password did not work. Check them, or reset your password.";
}

export function signUpMessage(code: string | undefined): string {
  if (code === "auth/network-request-failed") return NO_CONNECTION;
  return "The account could not be created. If you may have signed up before, sign in or reset your password.";
}

/** For confirming who you are before deletion, when already signed in. */
export function confirmMessage(code: string | undefined): string | null {
  switch (code) {
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "That password is not right. Nothing has been deleted.";
    case "auth/user-mismatch":
      return "That is a different Google account. Nothing has been deleted.";
    case "auth/too-many-requests":
      return `${TOO_MANY} Nothing has been deleted.`;
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
    case "auth/user-cancelled":
    case "auth/popup-blocked":
    case "auth/network-request-failed":
      return signInMessage(code);
    default:
      return "That did not work. Nothing has been deleted. Try again.";
  }
}

export const MIN_PASSWORD = 8;

/** Checked in the browser, before anything is sent. */
export const emailProblem = (email: string): string | null =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? null : "Enter an email address, like name@example.com.";
export const newPasswordProblem = (password: string): string | null =>
  password.length >= MIN_PASSWORD ? null : `Use at least ${MIN_PASSWORD} characters.`;
