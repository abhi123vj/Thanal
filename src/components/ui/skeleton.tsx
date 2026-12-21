"use client";

import { cn } from "cn";
import { usePathname } from "next/navigation";

/** A block that stands in for content still loading. Hidden from screen readers. */
export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div aria-hidden className={cn("skeleton rounded-lg", className)} {...props} />;
}

/** The outline of a Card, with its padding and shadow. */
function CardShell({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden
      className={cn("rounded-card border border-border bg-surface p-4 shadow-soft sm:p-5", className)}
      {...props}
    />
  );
}

/** A SectionHeading: the round icon and the title. */
function HeadingSkeleton({ width = "w-32", icon = true }: { width?: string; icon?: boolean }) {
  return (
    <div className="mb-3 flex min-h-11 items-center gap-3">
      {icon && <Skeleton className="size-10 shrink-0 rounded-full" />}
      <Skeleton className={cn("h-5", width)} />
    </div>
  );
}

/** The heading of Page: title, subtitle and the two round switches. */
function TitleSkeleton() {
  return (
    <div className="mb-4 flex min-h-11 items-start justify-between gap-2 sm:mb-6">
      <div className="min-w-0 flex-1">
        <Skeleton className="h-8 w-3/5 max-w-64 sm:h-9 lg:h-11" />
        <Skeleton className="mt-2 h-4 w-28" />
      </div>
      <div className="flex items-center gap-1">
        <Skeleton className="size-11 rounded-full" />
        <Skeleton className="size-11 rounded-full" />
      </div>
    </div>
  );
}

/** Home's own header: date and switches, the greeting, the weather (home-header.tsx). */
function HomeTitleSkeleton() {
  return (
    <div className="mb-4 sm:mb-6">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <Skeleton className="h-4 w-36" />
        <div className="flex items-center gap-1">
          <Skeleton className="size-11 rounded-full" />
          <Skeleton className="size-11 rounded-full" />
          <Skeleton className="size-11 rounded-full" />
        </div>
      </div>
      <Skeleton className="h-8 w-3/5 max-w-72 sm:h-9 lg:h-11" />
      <Skeleton className="mt-2 h-11 w-48 rounded-full" />
    </div>
  );
}

/** Home as it loads: the same panels, in the same places (home-screen.tsx). */
function HomeSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[68rem] p-4 lg:p-8">
      <HomeTitleSkeleton />
      <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-6">
        <div className="min-w-0 space-y-4">
          {/* Today: a line, the start button and the medication button. */}
          <div className="space-y-2 rounded-[2rem] bg-sunk p-2.5 pt-2 sm:space-y-3 sm:p-5">
            <Skeleton className="mx-1 my-1 h-4 w-44 bg-border" />
            <div className="flex min-h-20 items-center justify-center gap-3 rounded-3xl bg-primary shadow-soft">
              <span className="size-10 rounded-full bg-on-primary/15" />
              <span className="h-5 w-40 rounded-lg bg-on-primary/15" />
            </div>
            <Skeleton className="h-12 rounded-2xl border border-border bg-surface" />
          </div>
          {/* The daily check-in. */}
          <CardShell>
            <Skeleton className="h-5 w-36" />
            <Skeleton className="mt-2 h-4 w-4/5" />
            <Skeleton className="mt-3 h-11 w-40 rounded-xl" />
          </CardShell>
          {/* This month: three large figures. */}
          <CardShell>
            <HeadingSkeleton width="w-28" />
            <div className="grid grid-cols-3 gap-3 sm:gap-5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="border-t border-border pt-3">
                  <Skeleton className="h-10 w-10" />
                  <Skeleton className="mt-2 h-3 w-4/5" />
                </div>
              ))}
            </div>
          </CardShell>
        </div>
        <div className="min-w-0 space-y-4">
          {/* The month's calendar. */}
          <CardShell className="px-1.5 sm:px-5">
            <div className="px-2.5 sm:px-0">
              <HeadingSkeleton width="w-36" />
            </div>
            {/* Weekday letters, then plain day numbers, as in month-grid. */}
            <div className="grid grid-cols-7">
              {Array.from({ length: 7 }, (_, i) => (
                <div key={i} className="flex h-8 items-center justify-center">
                  <Skeleton className="h-3 w-3 rounded" />
                </div>
              ))}
              {Array.from({ length: 35 }, (_, i) => (
                <div key={i} className="flex h-13 items-center justify-center">
                  <Skeleton className="h-4 w-5 rounded-md" />
                </div>
              ))}
            </div>
            <div className="flex gap-4 px-3 pt-2">
              {["w-20", "w-28", "w-12", "w-16", "w-12"].map((w, i) => (
                <Skeleton key={i} className={cn("h-3", w)} />
              ))}
            </div>
          </CardShell>
          {/* Recent episodes. */}
          <div>
            <div className="mb-3 flex min-h-11 items-center justify-between">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-4 w-16" />
            </div>
            <div className="divide-y divide-border rounded-card border border-border bg-surface p-1.5 shadow-soft">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex min-h-16 items-center gap-3 px-2.5 py-2">
                  <Skeleton className="size-10 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          </div>
          {/* The way to Insights. */}
          <div className="flex min-h-14 items-center gap-3 rounded-card bg-secondary p-4">
            <Skeleton className="size-10 shrink-0 rounded-full bg-border" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-2/5 bg-border" />
              <Skeleton className="h-3 w-3/5 bg-border" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Any other page: a heading and a few cards. */
function GenericSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[40rem] p-4 lg:max-w-[44rem] lg:p-8">
      <TitleSkeleton />
      <div className="space-y-4">
        {[true, false, false].map((tall, i) => (
          <CardShell key={i}>
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
            {tall && <Skeleton className="mt-4 h-24 w-full" />}
          </CardShell>
        ))}
      </div>
    </div>
  );
}

/** The navigation's place, so that the page does not move when it appears (app-nav.tsx). */
function NavSkeleton() {
  return (
    <div
      aria-hidden
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:right-auto lg:w-60 lg:border-t-0 lg:border-r lg:px-4 lg:py-6"
    >
      <Skeleton className="mx-3 mb-6 hidden h-9 w-32 lg:block" />
      <div className="mx-auto flex max-w-[40rem] lg:flex-col lg:gap-1">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="flex min-h-14 flex-1 flex-col items-center justify-center gap-1.5 lg:min-h-12 lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:px-3"
          >
            <Skeleton className="h-5 w-5 rounded-md" />
            <Skeleton className="h-3 w-12 lg:h-4 lg:w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * A signed-in page while the session or the records load: the navigation, and
 * the shape of the page being opened. Screen readers hear the label once.
 */
export function AppSkeleton({ label }: { label: string }) {
  const path = usePathname();
  return (
    <div role="status" aria-live="polite" className="pb-24 lg:pb-8 lg:pl-60">
      <span className="sr-only">{label}</span>
      <div aria-hidden>{path === "/home" ? <HomeSkeleton /> : <GenericSkeleton />}</div>
      <NavSkeleton />
    </div>
  );
}

/** A page without the navigation, such as the welcome pages. */
export function PageSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div aria-hidden>
        <GenericSkeleton />
      </div>
    </div>
  );
}
