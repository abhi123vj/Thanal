"use client";

import Link from "next/link";
import { useText } from "@/components/text-provider";
import { Card } from "@/components/ui/card";
import { PasswordForm, ResetForm } from "./email-forms";
import { GoogleButton } from "./google-button";
import { linkClass } from "./link-class";
import { RedirectSignedIn } from "./session-gates";
import { SharedComputerNotice } from "./shared-computer-notice";

const main = "mx-auto w-full max-w-[40rem] p-4";

export function SignInPage() {
  const { t } = useText();
  return (
    <main className={main}>
      <RedirectSignedIn />
      <h1 className="mb-6 text-2xl font-semibold">{t("auth.signInTitle")}</h1>
      <Card>
        <PasswordForm mode="signIn" />
      </Card>
      <div className="my-4 flex flex-wrap gap-x-6">
        <Link href="/reset-password" className={linkClass}>
          {t("auth.forgot")}
        </Link>
        <Link href="/signup" className={linkClass}>
          {t("auth.createAnAccount")}
        </Link>
      </div>
      <GoogleButton />
      <p className="mt-3 text-sm text-text-muted">{t("auth.googleNote")}</p>
      <SharedComputerNotice />
    </main>
  );
}

export function SignUpPage() {
  const { t } = useText();
  return (
    <main className={main}>
      <RedirectSignedIn />
      <h1 className="text-2xl font-semibold">{t("auth.createAnAccount")}</h1>
      <p className="mt-2 mb-6 text-text-muted">{t("auth.signUpNote")}</p>
      <Card>
        <PasswordForm mode="signUp" />
      </Card>
      <div className="my-4 flex flex-wrap gap-x-6">
        <Link href="/login" className={linkClass}>
          {t("auth.haveAccount")}
        </Link>
        <Link href="/reset-password" className={linkClass}>
          {t("auth.forgot")}
        </Link>
      </div>
      <GoogleButton />
      <SharedComputerNotice />
    </main>
  );
}

export function ResetPage() {
  const { t } = useText();
  return (
    <main className={main}>
      <h1 className="text-2xl font-semibold">{t("auth.resetTitle")}</h1>
      <p className="mt-2 mb-6 text-text-muted">{t("auth.resetNote")}</p>
      <ResetForm />
    </main>
  );
}
