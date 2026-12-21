import { ChevronLeft } from "lucide-react";
import Link from "next/link";

/** The frame of every signed-in page. */
export function Page({
  title,
  subtitle,
  back,
  wide = false,
  actions,
  children,
}: {
  title: string;
  /** One short line, so that the page does not start lower. */
  subtitle?: string;
  back?: { href: string; label: string };
  wide?: boolean;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main className={`mx-auto w-full p-4 lg:p-8 ${wide ? "max-w-[68rem]" : "max-w-[40rem] lg:max-w-[44rem]"}`}>
      {back && (
        <Link
          href={back.href}
          className="-ml-2 inline-flex min-h-11 items-center gap-1 pr-2 text-primary-strong print:hidden"
        >
          <ChevronLeft aria-hidden className="size-5" />
          {back.label}
        </Link>
      )}
      <div className="mb-4 flex min-h-11 items-start justify-between gap-2 sm:mb-6">
        <div className="min-w-0">
          <h1 className="font-display text-[1.75rem] leading-tight sm:text-[2rem] lg:text-[2.5rem] [:lang(ml)_&]:text-[1.6rem] lg:[:lang(ml)_&]:text-[2.1rem]">
            {title}
          </h1>
          {subtitle && <p className="mt-0.5 text-text-muted">{subtitle}</p>}
        </div>
        {actions}
      </div>
      {children}
    </main>
  );
}
