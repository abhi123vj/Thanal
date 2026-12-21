import { GoogleButton } from "@/features/auth/components/google-button";
import { RedirectSignedIn } from "@/features/auth/components/session-gates";

export default function Login() {
  return (
    <main className="mx-auto w-full max-w-[40rem] p-4">
      <RedirectSignedIn />
      <h1 className="text-2xl font-semibold">Sign in to Thanal</h1>
      <p className="mt-2 mb-6 text-text-muted">
        A new account is created if you do not have one.
      </p>
      <GoogleButton />
    </main>
  );
}
