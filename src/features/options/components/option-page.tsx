"use client";

import { Page } from "@/components/page";
import type { OptionKind } from "../domain/options";
import { OPTION_PAGE_TITLES, OptionSettings } from "./option-settings";

const NOTES: Partial<Record<OptionKind, string>> = {
  trigger:
    "Things you notice before an attack. Thanal shows how often each was recorded alongside an episode, never that it caused one.",
};

export function OptionPage({ kind }: { kind: "symptom" | "trigger" | "relief" }) {
  return (
    <Page title={OPTION_PAGE_TITLES[kind] ?? ""} back={{ href: "/settings", label: "Settings" }}>
      {NOTES[kind] && <p className="mb-4 text-text-muted">{NOTES[kind]}</p>}
      <OptionSettings kind={kind} />
    </Page>
  );
}
