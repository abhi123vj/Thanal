"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { signOut } from "../data/session";
import { useSession } from "./session-provider";

export function AccountPanel() {
  const session = useSession();
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");

  async function handleSignOut() {
    setState("busy");
    try {
      await signOut();
      // A full load drops everything still held in memory.
      window.location.replace("/login");
    } catch {
      setState("failed");
    }
  }

  return (
    <section className="mt-6">
      <p className="break-words">Signed in as {session?.email}</p>
      <Button
        variant="outline"
        className="mt-4 h-11"
        disabled={state === "busy"}
        onClick={handleSignOut}
      >
        Sign out
      </Button>
      <p role="status" className="mt-3 text-danger empty:hidden">
        {state === "failed" &&
          "This device's copy may not have been cleared. Close other Thanal tabs, then try again."}
      </p>
    </section>
  );
}
