"use client";

import { useLayoutEffect } from "react";
import { useText } from "@/components/text-provider";
import { Skeleton } from "@/components/ui/skeleton";
import { card, Or, title } from "./auth-parts";
import { AuthShell } from "./auth-shell";
import { linkClass } from "./link-class";
import { SharedComputerNotice } from "./shared-computer-notice";

/**
 * The sign-in page before it can be used. Shown while signing out clears this
 * device. The words around the fields are the real ones, so the heights match
 * and the real page, loaded anew, takes its place without a jump.
 */
export function SignInSkeleton({ label }: { label: string }) {
  const { t } = useText();
  // The page being left may be scrolled; the sign-in page opens at its top.
  useLayoutEffect(() => {
    // In braces: newer browsers return a promise, which is not a clean-up.
    window.scrollTo(0, 0);
  }, []);
  return (
    <>
      <p role="status" className="sr-only">
        {label}
      </p>
      {/* Inert: following a link now would interrupt the clearing. */}
      <div inert>
        <AuthShell>
          <main>
            <h1 className={title}>{t("auth.signInTitle")}</h1>
            <div className={`${card} mt-8`}>
              <div className="space-y-4">
                {["w-16", "w-24"].map((width) => (
                  <div key={width}>
                    <div className="h-7 pt-1">
                      <Skeleton className={`h-4 ${width}`} />
                    </div>
                    <Skeleton className="h-11 rounded-xl" />
                  </div>
                ))}
                <Skeleton className="h-13 rounded-full" />
              </div>
              <span className={`${linkClass} mt-2`}>{t("auth.forgot")}</span>
              <Or />
              <Skeleton className="h-13 rounded-full" />
              <p className="mt-3 text-sm text-text-muted">{t("auth.googleNote")}</p>
            </div>
            <p className="mt-6">
              <span className={linkClass}>{t("auth.createAnAccount")}</span>
            </p>
            <SharedComputerNotice />
          </main>
        </AuthShell>
      </div>
    </>
  );
}
