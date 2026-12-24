"use client";

import { useState } from "react";
import { useText } from "@/components/text-provider";
import { Page } from "@/components/page";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { updateProfile } from "@/features/account/data/profile";
import { DEFAULT_CHECK_IN_QUESTIONS } from "@/features/account/domain/profile";
import { OptionSettings } from "@/features/options/components/option-settings";
import { useRecords } from "@/features/records/components/records-provider";
import { type Question, QUESTIONS } from "../domain/check-in";

/** CHK-1 and CHK-3. Off until the user turns it on. */
export function CheckInSettings() {
  const { t } = useText();
  const { userId, profile } = useRecords();
  /** What was just changed: a question, or the check-in itself. */
  const [changed, setChanged] = useState<{ item: Question | "all"; on: boolean } | null>(null);
  // Shown as tapped at once. The device's copy follows a moment later.
  const [enabled, setEnabled] = useState(profile?.checkInEnabled ?? false);
  const [shown, setShown] = useState<readonly string[]>(
    profile?.checkInFactorIds ?? DEFAULT_CHECK_IN_QUESTIONS,
  );

  return (
    <Page title={t("checkIn.title")} back={{ href: "/settings?section=diary", label: t("settings.sections.diary.title") }}>
      <p className="mb-4 text-text-muted">{t("checkIn.settings.note")}</p>
      <p role="status" className="mb-3 text-sm text-text-muted empty:hidden">
        {changed &&
          (changed.item === "all"
            ? t(changed.on ? "checkIn.settings.isOn" : "checkIn.settings.isOff")
            : t(changed.on ? "checkIn.settings.asked" : "checkIn.settings.notAsked", {
                name: t(`checkIn.question.${changed.item}`),
              }))}
      </p>
      <div className="space-y-4">
        <Card>
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="show-check-in" className="min-w-0 font-medium">
              {t("checkIn.settings.show")}
            </label>
            <Switch
              id="show-check-in"
              checked={enabled}
              onCheckedChange={(on) => {
                setEnabled(on);
                updateProfile(userId, { checkInEnabled: on });
                setChanged({ item: "all", on });
              }}
            />
          </div>
          {!enabled && (
            <p className="mt-1 text-sm text-text-muted">
              {t("checkIn.settings.keeps")}
            </p>
          )}
        </Card>
        <Card aria-labelledby="questions">
          <h2 id="questions" className="text-lg font-semibold">
            {t("checkIn.settings.questions")}
          </h2>
          <p className="mb-2 text-sm text-text-muted">{t("checkIn.settings.questionsNote")}</p>
          <ul>
            {QUESTIONS.map((q) => (
              <li key={q}>
                <label className="flex min-h-11 items-center gap-3">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-primary-strong"
                    checked={shown.includes(q)}
                    onChange={(event) => {
                      const others = shown.filter((id) => id !== q);
                      const next = event.target.checked
                        ? QUESTIONS.filter((id) => id === q || others.includes(id))
                        : others;
                      setShown(next);
                      updateProfile(userId, { checkInFactorIds: [...next] });
                      setChanged({ item: q, on: event.target.checked });
                    }}
                  />
                  {t(`checkIn.question.${q}`)}
                </label>
              </li>
            ))}
          </ul>
        </Card>
        <OptionSettings kind="check_in_factor" />
      </div>
    </Page>
  );
}
