import { type FirebaseApp, getApps, initializeApp } from "firebase/app";
import { type Auth, connectAuthEmulator, getAuth } from "firebase/auth";

/** Public values: every visitor's browser receives them. */
export type FirebaseSettings = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  /** Set only for local development and tests. */
  authEmulatorUrl?: string;
  firestoreEmulatorHost?: string;
};

let settings: FirebaseSettings | undefined;
let auth: Auth | undefined;

/** Called once in the browser with the settings the server provided. */
export function configureFirebase(value: FirebaseSettings) {
  settings ??= value;
}

export function getSettings(): FirebaseSettings {
  if (!settings) throw new Error("Firebase is not configured");
  return settings;
}

export function getFirebaseApp(): FirebaseApp {
  const { apiKey, authDomain, projectId, appId } = getSettings();
  return (
    getApps()[0] ?? initializeApp({ apiKey, authDomain, projectId, appId })
  );
}

export function getFirebaseAuth(): Auth {
  if (!auth) {
    auth = getAuth(getFirebaseApp());
    const { authEmulatorUrl } = getSettings();
    if (authEmulatorUrl) {
      connectAuthEmulator(auth, authEmulatorUrl, { disableWarnings: true });
    }
  }
  return auth;
}
