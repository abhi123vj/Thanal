"use client";

import { type LucideIcon, X } from "lucide-react";
import * as m from "motion/react-m";
import { Dialog } from "radix-ui";
import { useRef } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "./button";
import { inputClass } from "./field";

/** What <Field> gives its control. */
export type ControlProps = {
  id: string;
  className?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

/**
 * A field that can be typed in, or tapped to choose from a panel. `inputMode`
 * none keeps a phone's keyboard away from the panel; a real keyboard still works.
 */
export function PickerInput({
  icon: Icon,
  onOpen,
  ...props
}: ControlProps & {
  icon: LucideIcon;
  value: string;
  placeholder: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onBlur: () => void;
  onOpen: () => void;
}) {
  return (
    <span className="relative block">
      <input
        {...props}
        type="text"
        inputMode="none"
        autoComplete="off"
        aria-haspopup="dialog"
        onClick={onOpen}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown") return;
          event.preventDefault();
          onOpen();
        }}
        className={`${props.className ?? inputClass} cursor-pointer pr-10 tabular-nums transition-colors duration-150 placeholder:text-text-muted hover:border-primary-strong`}
      />
      <Icon
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-primary-strong"
      />
    </span>
  );
}

/** From the bottom of a phone, in the middle of a larger screen. */
export function PickerDialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const { t } = useText();
  const content = useRef<HTMLDivElement>(null);
  const field = useRef<Element | null>(null);
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade bg-black/50" />
        <Dialog.Content
          asChild
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            // There is no trigger for Radix to go back to.
            event.preventDefault();
            if (field.current instanceof HTMLElement) field.current.focus();
          }}
          onOpenAutoFocus={(event) => {
            field.current = document.activeElement;
            const start = content.current?.querySelector<HTMLElement>("[data-autofocus]");
            if (!start) return;
            event.preventDefault();
            start.focus();
          }}
        >
          <m.div
            ref={content}
            data-picker
            initial={{ y: 12 }}
            animate={{ y: 0 }}
            // Portals bubble through React: the form must not take a move of
            // focus in here for the end of an edit.
            onBlur={(event) => event.stopPropagation()}
            className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[94dvh] w-full max-w-[26rem] overflow-y-auto rounded-t-3xl border border-border bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-text shadow-soft outline-none sm:inset-y-0 sm:my-auto sm:h-fit sm:rounded-3xl"
          >
            <div className="mb-2 flex min-h-11 items-center justify-between gap-3">
              <Dialog.Title className="text-sm font-medium text-text-muted">{title}</Dialog.Title>
              <Dialog.Close asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("common.close")}
                  className="-mr-2 rounded-full text-text-muted"
                >
                  <X aria-hidden className="size-5" />
                </Button>
              </Dialog.Close>
            </div>
            {children}
          </m.div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** One choice in either picker: a day, a month, an hour, a minute. */
export const choiceClass = (chosen: boolean) =>
  `flex min-h-11 w-full items-center justify-center rounded-xl border text-base tabular-nums outline-none transition-colors duration-150 focus-visible:ring-[3px] focus-visible:ring-ring disabled:cursor-not-allowed disabled:text-text-muted disabled:opacity-45 ${
    chosen
      ? "border-primary-strong bg-primary font-semibold text-on-primary"
      : "border-transparent enabled:hover:bg-primary-soft"
  }`;

/** A ring around today's number, here and in History's calendar. Not only a colour. */
export const TODAY_CLASS =
  "inline-flex size-7 items-center justify-center rounded-full font-semibold ring-[1.5px] ring-primary-strong";
