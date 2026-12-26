import { z } from "zod";

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];
/** Light until the person chooses otherwise (D-72). */
export const DEFAULT_THEME: Theme = "light";

/** Change this when the processing of data changes, and people are asked again. */
export const CONSENT_VERSION = "2026-12";

/** The built-in check-in questions, all shown until the user chooses (CHK-3). */
export const DEFAULT_CHECK_IN_QUESTIONS = [
  "headache",
  "wellbeing",
  "sleep_quality",
  "stress",
  "hydration",
];

export const profileSchema = z.object({
  consentVersion: z.string(),
  consentedAt: z.date(),
  theme: z.enum(THEMES),
  hiddenOptionIds: z.array(z.string()).max(100),
  // v1.2. Older profiles lack these: the check-in is off (CHK-1).
  checkInEnabled: z.boolean().default(false),
  /** The built-in questions shown. Custom ones show unless archived. */
  checkInFactorIds: z.array(z.string()).max(30).default(DEFAULT_CHECK_IN_QUESTIONS),
});
export type Profile = z.infer<typeof profileSchema>;
