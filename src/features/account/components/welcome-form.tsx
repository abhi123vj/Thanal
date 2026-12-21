"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useRecords } from "@/features/records/components/records-provider";
import { giveConsent } from "../data/profile";
import { CONSENT_VERSION } from "../domain/profile";

export function WelcomeForm() {
  const { userId, status, profile } = useRecords();
  const router = useRouter();
  const [agreed, setAgreed] = useState(false);
  const done = profile?.consentVersion === CONSENT_VERSION;
  useEffect(() => {
    if (done) router.replace("/home");
  }, [done, router]);
  return (
    <div className="mt-4">
      <label className="flex min-h-11 items-start gap-3">
        <input
          type="checkbox"
          className="mt-1 size-5 shrink-0"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
        />
        I agree to Thanal storing the health information I enter.
      </label>
      <Button
        size="lg"
        className="mt-4 w-full"
        disabled={!agreed || done || status !== "ready"}
        onClick={() => giveConsent(userId, profile)}
      >
        Agree and continue
      </Button>
    </div>
  );
}
