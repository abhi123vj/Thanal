"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useText } from "@/components/text-provider";
import { AppSkeleton } from "@/components/ui/skeleton";
import { CONSENT_VERSION } from "@/features/account/domain/profile";
import { useRecords } from "./records-provider";

/** Sends people who have not agreed to the current text to /welcome (AUTH-6). */
export function RequireConsent({ children }: { children: React.ReactNode }) {
  const { status, profile } = useRecords();
  const router = useRouter();
  const { t } = useText();
  const missing = status === "ready" && profile?.consentVersion !== CONSENT_VERSION;
  useEffect(() => {
    if (missing) router.replace("/welcome");
  }, [missing, router]);
  if (missing) return null;
  if (status === "loading") return <AppSkeleton label={t("common.loading")} />;
  if (status === "error") {
    return (
      <div role="alert" className="mx-auto max-w-[40rem] p-4">
        <p>{t("sync.loadFailed")}</p>
        <button
          type="button"
          className="mt-2 min-h-11 text-primary-strong underline"
          onClick={() => window.location.reload()}
        >
          {t("common.tryAgain")}
        </button>
      </div>
    );
  }
  return children;
}
