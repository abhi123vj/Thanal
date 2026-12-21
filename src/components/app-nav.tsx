"use client";

import { ChartColumn, CalendarDays, House, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/home", label: "Home", icon: House },
  { href: "/history", label: "History", icon: CalendarDays },
  { href: "/insights", label: "Insights", icon: ChartColumn },
  { href: "/settings", label: "Settings", icon: Settings },
];

/** Along the bottom on a phone, where a thumb reaches it; at the side from 1024 px. */
export function AppNav() {
  const path = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:right-auto lg:w-60 lg:border-t-0 lg:border-r lg:px-4 lg:py-6 print:hidden"
    >
      <p aria-hidden className="mb-6 hidden px-3 text-xl font-semibold lg:block">
        Thanal
      </p>
      <ul className="mx-auto flex max-w-[40rem] lg:flex-col lg:gap-1">
        {items.map(({ href, label, icon: Icon }) => {
          const current = path === href || path.startsWith(`${href}/`);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-xl lg:px-3 lg:text-base ${
                  current
                    ? "font-semibold text-text lg:bg-primary"
                    : "text-text-muted hover:text-text lg:hover:bg-primary-soft"
                }`}
              >
                <span
                  aria-hidden
                  className={`flex h-7 w-12 items-center justify-center rounded-full lg:w-auto lg:bg-transparent ${
                    current ? "bg-primary" : ""
                  }`}
                >
                  <Icon className="size-5" />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
