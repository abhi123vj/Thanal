"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useText } from "@/components/text-provider";
import { AppSkeleton, PageSkeleton } from "@/components/ui/skeleton";
import { useSession } from "./session-provider";

/**
 * Sends signed-out visitors to the login page. This is a convenience only:
 * the Firestore rules are what protect the records.
 */
export function RequireSession({
  children,
  shell = false,
}: {
  children: React.ReactNode;
  /** Inside the signed-in layout: show the navigation while loading too. */
  shell?: boolean;
}) {
  const session = useSession();
  const router = useRouter();
  const { t } = useText();
  useEffect(() => {
    if (session === null) router.replace("/login");
  }, [session, router]);
  if (!session) {
    const label = t("common.loading");
    return shell ? <AppSkeleton label={label} /> : <PageSkeleton label={label} />;
  }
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
