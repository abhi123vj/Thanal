"use client";

import { useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { signInWithGoogle } from "../data/session";
import { type AuthProblem, errorCode, signInMessage } from "../domain/sign-in-error";
import { useSession } from "./session-provider";

export function GoogleButton() {
  const session = useSession();
  const [busy, setBusy] = useState(false);
  const { t } = useText();
  const [message, setMessage] = useState<AuthProblem | null>(null);

  async function handleClick() {
    setBusy(true);
    setMessage(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      setMessage(signInMessage(errorCode(error)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Button
        variant="outline"
        className="min-h-12 w-full text-base"
        disabled={busy || session === undefined}
        onClick={handleClick}
      >
        {t(busy ? "auth.googleWaiting" : "auth.google")}
      </Button>
      <p role="status" className="mt-3 text-danger empty:hidden">
        {message && t(`auth.problems.${message}`)}
      </p>
    </div>
  );
}
