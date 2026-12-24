"use client";

import { type LucideIcon, X } from "lucide-react";
import { Dialog } from "radix-ui";
import * as m from "motion/react-m";
import { useText } from "@/components/text-provider";
import { Button } from "./button";
import { IconBadge } from "./icon-badge";

/** A panel from the bottom of the screen. Focus stays inside while it is open. */
export function Sheet({
  open,
  onOpenChange,
  title,
  icon,
  description,
  footer,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  icon?: LucideIcon;
  description?: React.ReactNode;
  /** Stays visible at the bottom while the content scrolls. */
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { t } = useText();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 animate-fade bg-black/50" />
        <Dialog.Content asChild {...(!description && { "aria-describedby": undefined })}>
          <m.div
            initial={{ y: 12 }}
            animate={{ y: 0 }}
            className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-[40rem] flex-col rounded-t-3xl border-t border-border bg-surface outline-none"
          >
          <span aria-hidden className="mx-auto mt-2 h-1 w-10 rounded-full bg-control/40" />
          <header className={icon ? "px-4 pt-3 pb-2" : "px-4 pt-3"}>
            <div className="flex min-h-11 items-center gap-3 pr-12">
              {icon && <IconBadge icon={icon} />}
              <Dialog.Title className="min-w-0 text-xl font-semibold">{title}</Dialog.Title>
            </div>
            {description && (
              <Dialog.Description asChild>
                <div className="mt-1 text-text-muted">{description}</div>
              </Dialog.Description>
            )}
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
          {footer && (
            <footer className="border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {footer}
            </footer>
          )}
          {/* Last, so that opening still moves focus to the first field. */}
          <Dialog.Close asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("common.close")}
              className="absolute top-6 right-3 rounded-full text-text-muted"
            >
              <X aria-hidden className="size-5" />
            </Button>
          </Dialog.Close>
          </m.div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
