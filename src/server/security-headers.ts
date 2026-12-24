import "server-only";

type Sources = {
  authDomain: string;
  authEmulatorUrl?: string;
  firestoreEmulatorHost?: string;
  isDev: boolean;
};

/**
 * SEC-7. Firebase is the only other party the page talks to: records go to
 * Firestore, sign-in to Firebase Authentication through a window or frame on
 * the auth domain. Scripts need this request's nonce; 'strict-dynamic' lets
 * them load the Google sign-in script they need. The one image from elsewhere
 * is a Google account's photo (D-62). Weather is asked of this server, which
 * asks the provider, so the page connects to no one new.
 */
export function contentSecurityPolicy(nonce: string, s: Sources): string {
  const emulators = [
    s.authEmulatorUrl,
    s.firestoreEmulatorHost && `http://${s.firestoreEmulatorHost}`,
  ].filter(Boolean);
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${s.isDev ? " 'unsafe-eval'" : ""}`,
    // Components set positions in style attributes. Styles cannot run code.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://lh3.googleusercontent.com",
    "font-src 'self'",
    [
      "connect-src 'self'",
      "https://firestore.googleapis.com",
      "https://identitytoolkit.googleapis.com",
      "https://securetoken.googleapis.com",
      "https://www.googleapis.com",
      ...emulators,
    ].join(" "),
    ["frame-src 'self'", `https://${s.authDomain}`, "https://apis.google.com", ...emulators].join(" "),
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    // The emulators are plain HTTP, so only a real project upgrades.
    ...(emulators.length ? [] : ["upgrade-insecure-requests"]),
  ];
  return directives.join("; ");
}

/** Headers that are the same on every response. */
export const STATIC_HEADERS: Record<string, string> = {
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  // Google sign-in opens a window that must be able to report back.
  "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
  // The location is asked only for Home's weather, and only after a tap (D-62).
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(self), payment=(), usb=()",
  "X-Frame-Options": "DENY",
};
