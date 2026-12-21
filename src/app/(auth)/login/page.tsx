import Link from "next/link";
import { Card } from "@/components/ui/card";
import { PasswordForm } from "@/features/auth/components/email-forms";
import { GoogleButton } from "@/features/auth/components/google-button";
import { linkClass } from "@/features/auth/components/link-class";
import { RedirectSignedIn } from "@/features/auth/components/session-gates";
import { SharedComputerNotice } from "@/features/auth/components/shared-computer-notice";

export default function Login() {
  return (
    <main className="mx-auto w-full max-w-[40rem] p-4">
      <RedirectSignedIn />
      <h1 className="mb-6 text-2xl font-semibold">Sign in to Thanal</h1>
      <Card>
        <PasswordForm mode="signIn" />
      </Card>
      <div className="my-4 flex flex-wrap gap-x-6">
        <Link href="/reset-password" className={linkClass}>
          Forgot your password?
        </Link>
        <Link href="/signup" className={linkClass}>
          Create an account
        </Link>
      </div>
      <GoogleButton />
      <p className="mt-3 text-sm text-text-muted">
        With Google, a new account is created if you do not have one. Thanal is for people aged 18
        or over.
      </p>
      <SharedComputerNotice />
    </main>
  );
}
