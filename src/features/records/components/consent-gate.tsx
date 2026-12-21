"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { CONSENT_VERSION } from "@/features/account/domain/profile";
import { useRecords } from "./records-provider";

/** Sends people who have not agreed to the current text to /welcome (AUTH-6). */
export function RequireConsent({ children }: { children: React.ReactNode }) {
  const { status, profile } = useRecords();
  const router = useRouter();
  const missing = status === "ready" && profile?.consentVersion !== CONSENT_VERSION;
  useEffect(() => {
    if (missing) router.replace("/welcome");
  }, [missing, router]);
  if (missing) return null;
  if (status === "loading") return <p className="p-4 text-text-muted">Loading</p>;
  if (status === "error") {
    return (
      <div role="alert" className="mx-auto max-w-[40rem] p-4">
        <p>Your records could not be loaded. Nothing has been deleted.</p>
        <button
          type="button"
          className="mt-2 min-h-11 text-primary-strong underline"
          onClick={() => window.location.reload()}
        >
          Try again
        </button>
      </div>
    );
  }
  return children;
}
