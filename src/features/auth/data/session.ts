import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from "firebase/auth";
import {
  configureFirebase,
  type FirebaseSettings,
  getFirebaseAuth,
} from "@/lib/firebase/client";

export type { FirebaseSettings };

/** Google's name and photo are deliberately left out: Thanal has no use for them. */
export type SessionUser = { id: string; email: string | null };

export function watchSession(
  settings: FirebaseSettings,
  onChange: (user: SessionUser | null) => void,
): () => void {
  configureFirebase(settings);
  return onAuthStateChanged(getFirebaseAuth(), (user) =>
    onChange(user && { id: user.uid, email: user.email }),
  );
}

/** Call directly from a click, or browsers block the window. */
export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  // Lets people on a shared device pick an account instead of reusing the last.
  provider.setCustomParameters({ prompt: "select_account" });
  await signInWithPopup(getFirebaseAuth(), provider);
}

export async function signOut() {
  const { clearLocalRecords } = await import("@/lib/firebase/firestore");
  await firebaseSignOut(getFirebaseAuth());
  await clearLocalRecords();
}
