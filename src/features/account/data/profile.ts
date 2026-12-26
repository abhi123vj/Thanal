import { serverTimestamp } from "firebase/firestore";
import { commit } from "@/lib/firebase/records";
import { CONSENT_VERSION, type Profile, profileSchema, type Theme } from "../domain/profile";

const path = (userId: string) => `users/${userId}`;

/**
 * First consent creates the profile, with the theme already on screen; a new
 * version updates only the consent.
 */
export function giveConsent(userId: string, current: Profile | null, theme: Theme): void {
  const consent = { consentVersion: CONSENT_VERSION, consentedAt: serverTimestamp() };
  commit([
    current
      ? { kind: "update", path: path(userId), data: consent, stamp: false }
      : {
          kind: "create",
          path: path(userId),
          data: { ...consent, theme, hiddenOptionIds: [] },
          stamp: false,
        },
  ]);
}

type Editable = "theme" | "hiddenOptionIds" | "checkInEnabled" | "checkInFactorIds";

export function updateProfile(userId: string, changes: Partial<Pick<Profile, Editable>>): void {
  const parsed = profileSchema
    .pick({ theme: true, hiddenOptionIds: true, checkInEnabled: true, checkInFactorIds: true })
    .partial()
    .parse(changes);
  // The partial schema fills in defaults, which must not overwrite stored values.
  const data = Object.fromEntries(
    Object.keys(changes).map((key) => [key, parsed[key as Editable]]),
  );
  commit([{ kind: "update", path: path(userId), data, stamp: false }]);
}
