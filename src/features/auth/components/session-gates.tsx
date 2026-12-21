"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useText } from "@/components/text-provider";
import { useSession } from "./session-provider";

/**
 * Sends signed-out visitors to the login page. This is a convenience only:
 * the Firestore rules are what protect the records.
 */
export function RequireSession({ children }: { children: React.ReactNode }) {
  const session = useSession();
  const router = useRouter();
  const { t } = useText();
  useEffect(() => {
    if (session === null) router.replace("/login");
  }, [session, router]);
  if (!session) return <p className="p-4 text-text-muted">{t("common.loading")}</p>;
  return children;
}

export function RedirectSignedIn() {
  const session = useSession();
  const router = useRouter();
  useEffect(() => {
    if (session) router.replace("/home");
  }, [session, router]);
  return null;
}
