"use client";

import { useState } from "react";
import { useSession } from "@/features/auth/components/session-provider";
import { resendVerification } from "@/features/auth/data/session";

export function VerifyEmail() {
  const session = useSession();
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
      <p>This address is not confirmed yet. Use the link we emailed you.</p>
      {state !== "sent" && (
        <button
          type="button"
          className="min-h-11 text-primary-strong underline disabled:opacity-50"
          disabled={state === "busy"}
          onClick={handleClick}
        >
          Send the email again
        </button>
      )}
      <p role="status" className="empty:hidden">
        {state === "sent" && "Sent. It may take a few minutes to arrive."}
        {state === "failed" && "The email could not be sent. Try again later."}
      </p>
    </div>
  );
}
