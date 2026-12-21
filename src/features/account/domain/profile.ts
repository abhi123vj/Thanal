import { z } from "zod";

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

/** Change this when the processing of data changes, and people are asked again. */
export const CONSENT_VERSION = "2026-12";

export const profileSchema = z.object({
  consentVersion: z.string(),
  consentedAt: z.date(),
  theme: z.enum(THEMES),
  hiddenOptionIds: z.array(z.string()).max(100),
});
export type Profile = z.infer<typeof profileSchema>;
