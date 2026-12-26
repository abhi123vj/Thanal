"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { checkAccount } from "@/features/auth/data/session";
import { useRecords } from "@/features/records/components/records-provider";
import { giveConsent } from "../data/profile";
import { CONSENT_VERSION } from "../domain/profile";
import { DeleteAccount } from "./delete-account";
import { SignOut } from "./sign-out";
import { deviceTheme } from "./theme";

export function WelcomeForm() {
  const { userId, status, profile } = useRecords();
  const router = useRouter();
  const { t } = useText();
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const done = profile?.consentVersion === CONSENT_VERSION;
  useEffect(() => {
    if (done) router.replace("/home");
  }, [done, router]);

  async function handleAgree() {
    setBusy(true);
    // The account may have been deleted on another device. A session outlives
    // it for a while, and would create records that nobody could reach.
    if ((await checkAccount()) !== "gone") giveConsent(userId, profile, deviceTheme());
    setBusy(false);
  }

  return (
    <>
      <label className="mt-6 flex min-h-11 items-start gap-3">
        <input
          type="checkbox"
          className="mt-0.5 size-5 shrink-0 accent-primary-strong"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
        />
        {t("welcome.agree")}
      </label>
      <Button
        size="lg"
        className="mt-4 w-full"
        disabled={!agreed || busy || done || status !== "ready"}
        onClick={handleAgree}
      >
        {t("welcome.continue")}
      </Button>
      <section className="mt-8 border-t border-border pt-4">
        <h2 className="font-semibold">{t("welcome.disagree")}</h2>
        <p className="mt-1 mb-3 text-text-muted">
          {t(profile ? "welcome.keepsRecords" : "welcome.nothingStored")}
        </p>
        <div className="space-y-3">
          <SignOut />
          <DeleteAccount
            label={t(profile ? "account.delete.button" : "account.delete.signInButton")}
          />
        </div>
      </section>
    </>
  );
}
