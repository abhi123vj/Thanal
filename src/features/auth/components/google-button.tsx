"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { signInWithGoogle } from "../data/session";
import { errorCode, signInMessage } from "../domain/sign-in-error";
import { useSession } from "./session-provider";

export function GoogleButton() {
  const session = useSession();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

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
        className="h-12 w-full text-base"
        disabled={busy || session === undefined}
        onClick={handleClick}
      >
        {busy ? "Waiting for Google" : "Continue with Google"}
      </Button>
      <p role="status" className="mt-3 text-danger empty:hidden">
        {message}
      </p>
    </div>
  );
}
