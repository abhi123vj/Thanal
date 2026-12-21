import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { IconBadge } from "./icon-badge";

/** The title of a card or a part of a page, with an optional way to see more. */
export function SectionHeading({
  id,
  title,
  icon,
  link,
}: {
  id: string;
  title: string;
  icon?: LucideIcon;
  link?: { href: string; label: string };
}) {
  return (
    <div className="mb-3 flex min-h-11 items-center gap-3">
      {icon && <IconBadge icon={icon} />}
      <h2 id={id} className="min-w-0 flex-1 text-lg font-semibold">
        {title}
      </h2>
      {link && (
        <Link
          href={link.href}
          className="-mr-2 inline-flex min-h-11 shrink-0 items-center gap-0.5 rounded-lg px-2 text-sm font-medium text-primary-strong outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
        >
          {link.label}
          <ChevronRight aria-hidden className="size-4" />
        </Link>
      )}
    </div>
  );
}
