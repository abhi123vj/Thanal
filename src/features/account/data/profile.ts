import { serverTimestamp } from "firebase/firestore";
import { commit } from "@/lib/firebase/records";
import { CONSENT_VERSION, type Profile, profileSchema } from "../domain/profile";

const path = (userId: string) => `users/${userId}`;

/** First consent creates the profile; a new version updates only the consent. */
export function giveConsent(userId: string, current: Profile | null): void {
  const consent = { consentVersion: CONSENT_VERSION, consentedAt: serverTimestamp() };
  commit([
    current
      ? { kind: "update", path: path(userId), data: consent, stamp: false }
      : {
          kind: "create",
          path: path(userId),
          data: { ...consent, theme: "system", hiddenOptionIds: [] },
          stamp: false,
        },
  ]);
}

export function updateProfile(
  userId: string,
  changes: Partial<Pick<Profile, "theme" | "hiddenOptionIds">>,
): void {
  const data = profileSchema.pick({ theme: true, hiddenOptionIds: true }).partial().parse(changes);
  commit([{ kind: "update", path: path(userId), data, stamp: false }]);
}
