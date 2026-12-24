import {
  CircleHelp,
  KeyRound,
  Languages,
  type LucideIcon,
  NotebookPen,
  ShieldCheck,
  SunMoon,
  UserRound,
} from "lucide-react";

/** The parts of Settings, in order. Each is `/settings?section=…` (D-67). */
export const SECTIONS = [
  "profile",
  "preferences",
  "appearance",
  "diary",
  "privacy",
  "account",
  "help",
] as const;
export type SectionId = (typeof SECTIONS)[number];

export const SECTION_ICONS: Record<SectionId, LucideIcon> = {
  profile: UserRound,
  preferences: Languages,
  appearance: SunMoon,
  diary: NotebookPen,
  privacy: ShieldCheck,
  account: KeyRound,
  help: CircleHelp,
};

export const sectionHref = (id: SectionId) => `/settings?section=${id}`;

/** null for the list of sections, also when the address names none we know. */
export const sectionIn = (value: string | null): SectionId | null =>
  SECTIONS.find((id) => id === value) ?? null;
