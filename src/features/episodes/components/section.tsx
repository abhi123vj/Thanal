"use client";

import { ChevronDown, type LucideIcon } from "lucide-react";
import { useId, useState } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { IconBadge } from "@/components/ui/icon-badge";

/** Sections about the same thing, under one heading. */
export function SectionGroup({ title, children }: { title: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id}>
      <h2 id={id} className="mb-2 text-sm font-semibold text-text-muted">
        {title}
      </h2>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

/** Shows its value while closed, and opens for editing. */
export function Section({
  title,
  icon,
  value,
  preview,
  children,
}: {
  title: string;
  icon: LucideIcon;
  /** null reads "Not recorded". */
  value: React.ReactNode;
  /** A small picture of the value, while closed. */
  preview?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <Collapsible open={open} onOpenChange={setOpen} asChild>
      <section aria-labelledby={id} className="rounded-2xl bg-surface shadow-soft">
        <h3>
          <CollapsibleTrigger className="flex min-h-14 w-full items-center gap-3 rounded-2xl p-4 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <IconBadge icon={icon} />
            <span className="min-w-0 flex-1">
              <span id={id} className="block font-semibold">
                {title}
              </span>{" "}
              <span className="line-clamp-3 break-words whitespace-pre-line text-text-muted">
                {value ?? "Not recorded"}
              </span>
            </span>
            {!open && preview}
            <ChevronDown
              aria-hidden
              className={`size-5 shrink-0 text-text-muted transition-transform duration-150 ${open ? "rotate-180" : ""}`}
            />
          </CollapsibleTrigger>
        </h3>
        <CollapsibleContent className="px-4 pb-4">{children}</CollapsibleContent>
      </section>
    </Collapsible>
  );
}
