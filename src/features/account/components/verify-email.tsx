"use client";

import { useState } from "react";
import { useText } from "@/components/text-provider";
import { useSession } from "@/features/auth/components/session-provider";
import { resendVerification } from "@/features/auth/data/session";

export function VerifyEmail() {
  const session = useSession();
  const { t } = useText();
  const [state, setState] = useState<"idle" | "busy" | "sent" | "failed">("idle");
  if (!session || session.emailVerified) return null;

  async function handleClick() {
    setState("busy");
    await resendVerification().then(
      () => setState("sent"),
      () => setState("failed"),
    );
  }

  return (
    <div className="mt-1 text-sm text-text-muted">
      <p>{t("account.verify.note")}</p>
      {state !== "sent" && (
        <button
          type="button"
          className="min-h-11 text-primary-strong underline disabled:opacity-50"
          disabled={state === "busy"}
          onClick={handleClick}
        >
          {t("account.verify.again")}
        </button>
      )}
      <p role="status" className="empty:hidden">
        {(state === "sent" || state === "failed") && t(`account.verify.${state}`)}
      </p>
    </div>
  );
}
