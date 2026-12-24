"use client";

import { ChevronRight, LogOut, Settings, UserRound } from "lucide-react";
import Link from "next/link";
import { DropdownMenu } from "radix-ui";
import { useState } from "react";
import { useText } from "@/components/text-provider";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useSession } from "@/features/auth/components/session-provider";
import { signOut } from "@/features/auth/data/session";
import { isSynced } from "../data/sync";
import { Avatar } from "./avatar";

const item =
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-base outline-none select-none data-[highlighted]:bg-primary-soft";

/** Home's way to the profile, settings and signing out (D-62). */
export function ProfileMenu() {
  const session = useSession();
  const { t } = useText();
  // Asked only when signing out would lose something, or did not work.
  const [asking, setAsking] = useState<"unsynced" | "failed" | null>(null);
  if (!session) return null;
  const name = session.displayName;

  const leave = () => signOut().catch(() => setAsking("failed"));
  // Signing out clears this device, so it first checks that nothing is lost.
  async function handleSignOut() {
    if (await isSynced()) await leave();
    else setAsking("unsynced");
  }

  return (
    <>
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full outline-none transition-shadow duration-150 hover:ring-2 hover:ring-border focus-visible:ring-[3px] focus-visible:ring-ring data-[state=open]:ring-2 data-[state=open]:ring-primary-strong/40 print:hidden"
        >
          <Avatar user={session} />
          <span className="sr-only">{name ? `${t("profile.menu")}: ${name}` : t("profile.menu")}</span>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className="z-50 w-[17rem] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-border bg-surface p-1.5 text-text shadow-soft outline-none data-[state=open]:animate-fade"
        >
          <DropdownMenu.Label className="flex items-center gap-3 px-3 pt-2 pb-3">
            <Avatar user={session} className="size-11 text-lg" />
            <span className="min-w-0">
              <span className="block truncate font-semibold">{name ?? t("profile.noName")}</span>
              {session.email && (
                <span className="block truncate text-sm text-text-muted">{session.email}</span>
              )}
            </span>
          </DropdownMenu.Label>
          <DropdownMenu.Separator className="mx-2 h-px bg-border" />
          <DropdownMenu.Item asChild className={`${item} mt-1.5`}>
            <Link href="/settings?section=profile">
              <UserRound aria-hidden className="size-5 text-primary-strong" />
              <span className="flex-1">{t("profile.profileAndAccount")}</span>
              <ChevronRight aria-hidden className="size-4 text-text-muted" />
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild className={item}>
            <Link href="/settings">
              <Settings aria-hidden className="size-5 text-primary-strong" />
              <span className="flex-1">{t("profile.settings")}</span>
              <ChevronRight aria-hidden className="size-4 text-text-muted" />
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="mx-2 my-1.5 h-px bg-border" />
          <DropdownMenu.Item className={item} onSelect={() => void handleSignOut()}>
            <LogOut aria-hidden className="size-5 text-primary-strong" />
            <span className="flex-1">{t("account.signOut.button")}</span>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>
      <ConfirmDialog
        open={asking !== null}
        onOpenChange={(open) => !open && setAsking(null)}
        title={t(asking === "failed" ? "account.signOut.failed" : "account.signOut.wouldLose")}
        confirmLabel={t(asking === "failed" ? "account.signOut.button" : "account.signOut.anyway")}
        cancelLabel={t("account.signOut.stay")}
        onConfirm={() => void leave()}
      />
    </>
  );
}
