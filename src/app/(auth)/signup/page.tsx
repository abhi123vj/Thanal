import Link from "next/link";
import { Card } from "@/components/ui/card";
import { PasswordForm } from "@/features/auth/components/email-forms";
import { GoogleButton } from "@/features/auth/components/google-button";
import { linkClass } from "@/features/auth/components/link-class";
import { RedirectSignedIn } from "@/features/auth/components/session-gates";
import { SharedComputerNotice } from "@/features/auth/components/shared-computer-notice";

export default function SignUp() {
  return (
    <main className="mx-auto w-full max-w-[40rem] p-4">
      <RedirectSignedIn />
      <h1 className="text-2xl font-semibold">Create an account</h1>
      <p className="mt-2 mb-6 text-text-muted">
        Thanal is for people aged 18 or over. By creating an account you confirm that you are.
      </p>
      <Card>
        <PasswordForm mode="signUp" />
      </Card>
      <div className="my-4 flex flex-wrap gap-x-6">
        <Link href="/login" className={linkClass}>
          I have an account
        </Link>
        <Link href="/reset-password" className={linkClass}>
          Forgot your password?
        </Link>
      </div>
      <GoogleButton />
      <SharedComputerNotice />
    </main>
  );
}
