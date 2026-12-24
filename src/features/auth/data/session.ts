import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  configureFirebase,
  type FirebaseSettings,
  getFirebaseAuth,
} from "@/lib/firebase/client";
import { errorCode } from "../domain/sign-in-error";

export type { FirebaseSettings };

/**
 * The name and photo are the sign-in account's own (D-62): Google's, or a name
 * the person typed in Settings. They are shown on Home and in Settings, and
 * never copied into the records.
 */
export type SessionUser = {
  id: string;
  email: string | null;
  emailVerified: boolean;
  hasPassword: boolean;
  hasGoogle: boolean;
  displayName: string | null;
  photoUrl: string | null;
  /** When the sign-in account was made, as Firebase writes it. */
  createdAt: string | null;
};

const toSessionUser = (user: User): SessionUser => {
  const has = (id: string) => user.providerData.some((p) => p.providerId === id);
  return {
    id: user.uid,
    email: user.email,
    emailVerified: user.emailVerified,
    hasPassword: has(EmailAuthProvider.PROVIDER_ID),
    hasGoogle: has(GoogleAuthProvider.PROVIDER_ID),
    displayName: user.displayName?.trim() || null,
    // Only Google's photos, which the Content Security Policy allows.
    photoUrl: user.photoURL?.startsWith("https://lh3.googleusercontent.com/") ? user.photoURL : null,
    createdAt: user.metadata.creationTime ?? null,
  };
};

/** Firebase does not report a changed name, so watchSession is told here. */
let reportChange: (() => void) | null = null;

export const NAME_MAX_LENGTH = 60;

/** Needs a connection. An empty name removes it. */
export async function setDisplayName(name: string) {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw new Error("Signed out");
  const trimmed = name.trim().slice(0, NAME_MAX_LENGTH);
  await updateProfile(user, { displayName: trimmed || null });
  reportChange?.();
}

// --- Leaving ---
// While one of these is under way, the page shows it instead of its content.

export type Leaving =
  | "checking"
  | "signingOut"
  | "deleting"
  | "notCleared"
  | "clearedOffline"
  | null;

let leaving: Leaving = null;
const listeners = new Set<() => void>();
export const getLeaving = () => leaving;
export function setLeaving(value: Leaving) {
  leaving = value;
  for (const listener of listeners) listener();
}
export function watchLeaving(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Remembers that this device may hold a copy of someone's records, so that a
// session which ended while the page was closed is still cleaned up after.
const COPY = "thanal-local-copy";
function copyMark(action: "read" | "set" | "remove"): boolean {
  try {
    if (action === "set") localStorage.setItem(COPY, "1");
    if (action === "remove") localStorage.removeItem(COPY);
    return localStorage.getItem(COPY) !== null;
  } catch {
    return false; // Storage is blocked, so no copy was kept either.
  }
}

async function hasLocalCopy() {
  const { localCopies } = await import("@/lib/firebase/firestore");
  return (await localCopies().catch(() => [])).length > 0;
}

async function clearCopy() {
  const { clearLocalRecords } = await import("@/lib/firebase/firestore");
  await clearLocalRecords();
  copyMark("remove");
  // Other features keep small notes about records here (thanal:still-going:...).
  // The theme copy (thanal-theme) stays: it says nothing about health, and keeps
  // the sign-in page from flashing.
  // The workspace keeps "started here" notes in this tab (thanal:started:...).
  for (const storage of ["localStorage", "sessionStorage"] as const) {
    try {
      const store = window[storage];
      for (const key of Object.keys(store)) {
        if (key.startsWith("thanal:")) store.removeItem(key);
      }
    } catch {
      // Storage is blocked, so nothing was kept there.
    }
  }
}

/** Clears this device's copy, then loads a page anew, which empties memory too. */
export async function clearAndGoTo(path: "/" | "/login") {
  try {
    await clearCopy();
  } catch {
    setLeaving("notCleared");
    return;
  }
  if (navigator.onLine) {
    window.location.replace(path);
    return;
  }
  // No page can load offline yet, so wait to load it.
  setLeaving("clearedOffline");
  window.addEventListener("online", () => window.location.replace(path), { once: true });
}

export function watchSession(
  settings: FirebaseSettings,
  onChange: (user: SessionUser | null) => void,
): () => void {
  configureFirebase(settings);
  let hadUser = false;
  const report = () => {
    const user = getFirebaseAuth().currentUser;
    if (user) onChange(toSessionUser(user));
  };
  reportChange = report;
  const stop = onAuthStateChanged(getFirebaseAuth(), async (user) => {
    if (user) {
      hadUser = true;
      copyMark("set");
      onChange(toSessionUser(user));
      return;
    }
    // Signing out and deleting finish the work themselves.
    if (leaving && leaving !== "checking") return;
    if (hadUser) {
      // The session ended by itself: the account was deleted, its password was
      // reset, or another tab signed out.
      setLeaving("signingOut");
      await clearAndGoTo("/login");
      return;
    }
    // Left by a session that ended while the page was closed, or by a tab
    // that was closing. Cleared before anyone can sign in.
    if (copyMark("read") || (await hasLocalCopy())) {
      await clearCopy().catch(() => setLeaving("notCleared"));
    }
    onChange(null);
  });
  return () => {
    if (reportChange === report) reportChange = null;
    stop();
  };
}

// --- Signing in ---

function googleProvider(email?: string | null) {
  const provider = new GoogleAuthProvider();
  // Lets people on a shared device pick an account instead of reusing the last.
  provider.setCustomParameters(
    email ? { login_hint: email } : { prompt: "select_account" },
  );
  return provider;
}

/** Call directly from a click, or browsers block the window. */
export async function signInWithGoogle() {
  await signInWithPopup(getFirebaseAuth(), googleProvider());
}

export async function signInWithEmail(email: string, password: string) {
  await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
}

export async function signUpWithEmail(email: string, password: string) {
  const { user } = await createUserWithEmailAndPassword(getFirebaseAuth(), email, password);
  // Not awaited: a slow or refused email must not stop anyone (AUTH-9).
  sendEmailVerification(user).catch(() => {});
}

export async function resendVerification() {
  const user = getFirebaseAuth().currentUser;
  if (user) await sendEmailVerification(user);
}

/**
 * Throws only when there is no connection. Any other failure is kept quiet,
 * because it could reveal whether the address has an account (AUTH-3).
 */
export async function sendPasswordReset(email: string) {
  try {
    await sendPasswordResetEmail(getFirebaseAuth(), email);
  } catch (error) {
    if (errorCode(error) === "auth/network-request-failed") throw error;
  }
}

/**
 * For someone signed in, from Settings. The address is their own, so unlike
 * sendPasswordReset this can say that it failed.
 */
export async function sendPasswordLink() {
  const email = getFirebaseAuth().currentUser?.email;
  if (!email) throw new Error("Signed out");
  await sendPasswordResetEmail(getFirebaseAuth(), email);
}

/** Proves it is the owner. Without a password, opens Google: call from a click. */
export async function confirmIdentity(password: string | null) {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw new Error("Signed out");
  if (password === null) {
    await reauthenticateWithPopup(user, googleProvider(user.email));
  } else {
    await reauthenticateWithCredential(
      user,
      EmailAuthProvider.credential(user.email ?? "", password),
    );
  }
  return user;
}

// --- Ending ---

/**
 * Asks the server whether the account still exists. If not, the session ends
 * and watchSession clears up.
 */
export async function checkAccount(): Promise<"exists" | "gone" | "unknown"> {
  const user = getFirebaseAuth().currentUser;
  if (!user) return "gone";
  try {
    await reload(user);
    return "exists";
  } catch (error) {
    const code = errorCode(error);
    if (code !== "auth/user-token-expired" && code !== "auth/user-disabled") return "unknown";
    await firebaseSignOut(getFirebaseAuth());
    return "gone";
  }
}

/** Works offline. */
export async function signOut() {
  setLeaving("signingOut");
  try {
    await firebaseSignOut(getFirebaseAuth());
  } catch {
    setLeaving(null);
    throw new Error("Signing out failed");
  }
  await clearAndGoTo("/login");
}
