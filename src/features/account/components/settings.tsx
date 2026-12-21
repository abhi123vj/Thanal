"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { LanguageChoice } from "@/components/language-switch";
import { Page } from "@/components/page";
import { useText } from "@/components/text-provider";
import { Card } from "@/components/ui/card";
import { useSession } from "@/features/auth/components/session-provider";
import { DeleteAccount } from "./delete-account";
import { DownloadData } from "./download-data";
import { SignOut } from "./sign-out";
import { ThemeChoice } from "./theme-switch";
import { VerifyEmail } from "./verify-email";

const links = [
  { href: "/settings/symptoms", label: "options.titles.symptom" },
  { href: "/settings/triggers", label: "options.titles.trigger" },
  { href: "/settings/relief", label: "options.titles.relief" },
  { href: "/settings/medications", label: "medication.title" },
  { href: "/settings/check-in", label: "checkIn.title" },
  { href: "/reports", label: "reports.link" },
] as const;

export function Settings() {
  const session = useSession();
  const { t } = useText();
  return (
    <Page title={t("nav.settings")}>
    <div className="space-y-4">
      <Card>
        <LanguageChoice />
      </Card>
      <Card>
        <ThemeChoice />
      </Card>
      <Card className="py-1">
        <ul className="divide-y divide-control/40">
          {links.map(({ href, label }) => (
            <li key={href}>
              <Link href={href} className="flex min-h-12 items-center justify-between gap-2">
                {t(label)}
                <ChevronRight aria-hidden className="size-5 text-text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <h2 className="mb-1 text-lg font-semibold">{t("account.yourData")}</h2>
        <DownloadData />
      </Card>
      <Card>
        <h2 className="mb-1 text-lg font-semibold">{t("account.title")}</h2>
        <p className="break-words">{t("account.signedInAs", { email: session?.email ?? "" })}</p>
        <VerifyEmail />
        <p className="mt-3 mb-2 text-text-muted">{t("account.signOutNote")}</p>
        <SignOut />
        <p className="mt-6 mb-2 text-text-muted">{t("account.deleteNote")}</p>
        <DeleteAccount />
      </Card>
    </div>
    </Page>
  );
}
