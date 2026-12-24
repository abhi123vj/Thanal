import type { LucideIcon } from "lucide-react";

/** A small line icon on a soft tint. Decoration only: the text beside it says it all. */
export function IconBadge({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span
      aria-hidden
      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-strong print:hidden"
    >
      <Icon className="size-5" />
    </span>
  );
}
