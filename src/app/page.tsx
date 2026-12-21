import Link from "next/link";
import { Button } from "@/components/ui/button";
import { linkClass } from "@/features/auth/components/link-class";
import { RedirectSignedIn } from "@/features/auth/components/session-gates";

export default function Introduction() {
  return (
    <main className="mx-auto w-full max-w-[40rem] p-4">
      <RedirectSignedIn />
      <h1 className="text-2xl font-semibold">Thanal</h1>
      <p className="mt-2 text-text-muted">
        A personal migraine tracker that stays usable during a migraine.
      </p>
      <p className="mt-4">
        Record an attack with one tap and add details later. Your records are private to you.
      </p>
      <Button asChild size="lg" className="mt-6 w-full">
        <Link href="/login">Sign in</Link>
      </Button>
      <p className="mt-2 text-center">
        <Link href="/signup" className={linkClass}>
          Create an account
        </Link>
      </p>
    </main>
  );
}
