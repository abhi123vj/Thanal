"use client";

import { useState } from "react";
import { Page } from "@/components/page";
import { Card } from "@/components/ui/card";
import { updateProfile } from "@/features/account/data/profile";
import { DEFAULT_CHECK_IN_QUESTIONS } from "@/features/account/domain/profile";
import { OptionSettings } from "@/features/options/components/option-settings";
import { useRecords } from "@/features/records/components/records-provider";
import { QUESTION_LABELS, QUESTIONS } from "../domain/check-in";

/** CHK-1 and CHK-3. Off until the user turns it on. */
export function CheckInSettings() {
  const { userId, profile } = useRecords();
  const [message, setMessage] = useState("");
  // Shown as tapped at once. The device's copy follows a moment later.
  const [enabled, setEnabled] = useState(profile?.checkInEnabled ?? false);
  const [shown, setShown] = useState<readonly string[]>(
    profile?.checkInFactorIds ?? DEFAULT_CHECK_IN_QUESTIONS,
  );

  return (
    <Page title="Daily check-in" back={{ href: "/settings", label: "Settings" }}>
      <p className="mb-4 text-text-muted">
        A few optional questions about your day, from Home. It shows days without a headache
        too, which episodes alone cannot. A day you skip is never pointed out.
      </p>
      <p role="status" className="mb-3 text-sm text-text-muted empty:hidden">
        {message}
      </p>
      <div className="space-y-4">
        <Card>
          <label className="flex min-h-11 items-center gap-3 font-medium">
            <input
              type="checkbox"
              className="size-6 shrink-0 accent-primary-strong"
              checked={enabled}
              onChange={(event) => {
                setEnabled(event.target.checked);
                updateProfile(userId, { checkInEnabled: event.target.checked });
                setMessage(`The daily check-in is ${event.target.checked ? "on" : "off"}.`);
              }}
            />
            Show the daily check-in on Home
          </label>
          {!enabled && (
            <p className="mt-1 text-sm text-text-muted">
              Turning it off keeps the check-ins you already made.
            </p>
          )}
        </Card>
        <Card aria-labelledby="questions">
          <h2 id="questions" className="text-lg font-semibold">
            Questions
          </h2>
          <p className="mb-2 text-sm text-text-muted">Clear the ones you do not want to be asked.</p>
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
                      setMessage(
                        `${QUESTION_LABELS[q]} is ${event.target.checked ? "asked" : "not asked"}.`,
                      );
                    }}
                  />
                  {QUESTION_LABELS[q]}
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
