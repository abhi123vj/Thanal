import Link from "next/link";
import { Button } from "@/components/ui/button";
import { RedirectSignedIn } from "@/features/auth/components/session-gates";

export default function Introduction() {
  return (
    <main className="mx-auto w-full max-w-[40rem] p-4">
      <RedirectSignedIn />
      <h1 className="text-2xl font-semibold">Thanal</h1>
      <p className="mt-2 text-text-muted">
        A personal migraine tracker that stays usable during a migraine.
      </p>
      <Button asChild className="mt-6 h-12 w-full text-base">
        <Link href="/login">Sign in</Link>
      </Button>
    </main>
  );
}
