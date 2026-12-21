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
