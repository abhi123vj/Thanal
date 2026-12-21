"use client";

import { cn } from "cn";
import { Check } from "lucide-react";

/** A toggle that shows a check mark as well as a colour when it is on. */
export function Chip({
  pressed,
  className,
  children,
  ...props
}: React.ComponentProps<"button"> & { pressed: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        "inline-flex min-h-12 min-w-12 items-center justify-center gap-1.5 rounded-xl border px-3 text-left text-base outline-none transition-transform duration-150 active:scale-[0.97] focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50",
        pressed
          ? "border-primary bg-primary text-on-primary"
          : "border-control bg-surface text-text",
        className,
      )}
      {...props}
    >
      {pressed && <Check aria-hidden className="size-4 shrink-0" />}
      {children}
    </button>
  );
}
