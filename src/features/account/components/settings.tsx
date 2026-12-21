"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { useSession } from "@/features/auth/components/session-provider";
import { DeleteAccount } from "./delete-account";
import { DownloadData } from "./download-data";
import { SignOut } from "./sign-out";
import { ThemeChoice } from "./theme-switch";
import { VerifyEmail } from "./verify-email";

const links = [
  { href: "/settings/symptoms", label: "Symptoms" },
  { href: "/settings/triggers", label: "Possible triggers" },
  { href: "/settings/relief", label: "Relief methods" },
  { href: "/settings/medications", label: "Medications" },
  { href: "/settings/check-in", label: "Daily check-in" },
  { href: "/reports", label: "Reports" },
] as const;

export function Settings() {
  const session = useSession();
  return (
    <div className="space-y-4">
      <Card>
        <ThemeChoice />
      </Card>
      <Card className="py-1">
        <ul className="divide-y divide-control/40">
          {links.map(({ href, label }) => (
            <li key={href}>
              <Link href={href} className="flex min-h-12 items-center justify-between gap-2">
                {label}
                <ChevronRight aria-hidden className="size-5 text-text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <h2 className="mb-1 text-lg font-semibold">Your data</h2>
        <DownloadData />
      </Card>
      <Card>
        <h2 className="mb-1 text-lg font-semibold">Account</h2>
        <p className="break-words">Signed in as {session?.email}</p>
        <VerifyEmail />
        <p className="mt-3 mb-2 text-text-muted">
          Signing out removes the copy of your records from this device.
        </p>
        <SignOut />
        <p className="mt-6 mb-2 text-text-muted">
          Deleting your account removes all your records for good.
        </p>
        <DeleteAccount />
      </Card>
    </div>
  );
}
