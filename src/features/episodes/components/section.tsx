"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";

/** Shows its value while closed, and opens for editing. */
export function Section({
  title,
  value,
  children,
}: {
  title: string;
  /** null reads "Not recorded". */
  value: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <section aria-labelledby={`${id}-title`} className="rounded-xl bg-surface">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? `${id}-content` : undefined}
          onClick={() => setOpen(!open)}
          className="flex min-h-14 w-full items-center gap-3 rounded-xl p-4 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <span className="min-w-0 flex-1">
            <span id={`${id}-title`} className="block font-semibold">
              {title}
            </span>{" "}
            <span className="line-clamp-3 break-words whitespace-pre-line text-text-muted">
              {value ?? "Not recorded"}
            </span>
          </span>
          <ChevronDown aria-hidden className={`size-5 shrink-0 text-text-muted ${open ? "rotate-180" : ""}`} />
        </button>
      </h2>
      {open && (
        <div id={`${id}-content`} className="px-4 pb-4">
          {children}
        </div>
      )}
    </section>
  );
}
