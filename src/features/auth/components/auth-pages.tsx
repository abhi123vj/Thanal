"use client";

import Link from "next/link";
import { useText } from "@/components/text-provider";
import { card, Or, title } from "./auth-parts";
import { PasswordForm, ResetForm } from "./email-forms";
import { GoogleButton } from "./google-button";
import { linkClass } from "./link-class";
import { RedirectSignedIn } from "./session-gates";
import { SharedComputerNotice } from "./shared-computer-notice";

export function SignInPage() {
  const { t } = useText();
  return (
    <main>
      <RedirectSignedIn />
      <h1 className={title}>{t("auth.signInTitle")}</h1>
      <div className={`${card} mt-8`}>
        <PasswordForm mode="signIn" />
        <Link href="/reset-password" className={`${linkClass} mt-2`}>
          {t("auth.forgot")}
        </Link>
        <Or />
        <GoogleButton />
        <p className="mt-3 text-sm text-text-muted">{t("auth.googleNote")}</p>
      </div>
      <p className="mt-6">
        <Link href="/signup" className={linkClass}>
          {t("auth.createAnAccount")}
        </Link>
      </p>
      <SharedComputerNotice />
    </main>
  );
}

export function SignUpPage() {
  const { t } = useText();
  return (
    <main>
      <RedirectSignedIn />
      <h1 className={title}>{t("auth.createAnAccount")}</h1>
      <p className="mt-4 text-lg text-text-muted">{t("auth.signUpNote")}</p>
      <div className={`${card} mt-8`}>
        <PasswordForm mode="signUp" />
        <Or />
        <GoogleButton />
      </div>
      <p className="mt-6 flex flex-wrap gap-x-6">
        <Link href="/login" className={linkClass}>
          {t("auth.haveAccount")}
        </Link>
        <Link href="/reset-password" className={linkClass}>
          {t("auth.forgot")}
        </Link>
      </p>
      <SharedComputerNotice />
    </main>
  );
}

export function ResetPage() {
  const { t } = useText();
  return (
    <main>
      <h1 className={title}>{t("auth.resetTitle")}</h1>
      <p className="mt-4 text-lg text-text-muted">{t("auth.resetNote")}</p>
      <div className={`${card} mt-8`}>
        <ResetForm />
      </div>
    </main>
  );
}
