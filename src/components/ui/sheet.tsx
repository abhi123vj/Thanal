"use client";

import { Dialog } from "radix-ui";
import { cn } from "cn";

/** A panel from the bottom of the screen. Focus stays inside while it is open. */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  footer,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  /** Stays visible at the bottom while the content scrolls. */
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content
          {...(!description && { "aria-describedby": undefined })}
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-[40rem]",
            "flex-col rounded-t-xl border-t border-control/40 bg-surface outline-none",
          )}
        >
          <header className="px-4 pt-4">
            <Dialog.Title className="text-xl font-semibold">{title}</Dialog.Title>
            {description && (
              <Dialog.Description asChild>
                <div className="mt-1 text-text-muted">{description}</div>
              </Dialog.Description>
            )}
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
          {footer && (
            <footer className="border-t border-control/40 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {footer}
            </footer>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
