"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { signInWithGoogle } from "../data/session";
import { signInMessage } from "../domain/sign-in-error";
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
      const code =
        error instanceof Error && "code" in error ? String(error.code) : undefined;
      setMessage(signInMessage(code));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Button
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
