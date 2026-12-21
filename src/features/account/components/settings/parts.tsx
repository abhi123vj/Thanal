"use client";

import { cn } from "cn";
import { ChevronRight, Cloud, type LucideIcon, Smartphone } from "lucide-react";
import Link from "next/link";
import { useId } from "react";
import { useText } from "@/components/text-provider";

/** Where a choice is kept. Whether it has arrived is the sync indicator's to say (D-64). */
function KeptIn({ place }: { place: "device" | "account" }) {
  const { t } = useText();
  const Icon = place === "device" ? Smartphone : Cloud;
  return (
    <p className="flex items-center gap-1.5 text-sm text-text-muted">
      <Icon aria-hidden className="size-4 shrink-0" />
      {t(`settings.kept.${place}`)}
    </p>
  );
}

/** Settings that belong together, between hairlines rather than in a card. */
export function Group({
  title,
  kept,
  children,
}: {
  title: string;
  kept?: "device" | "account";
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5">
        <h3 id={id} className="font-semibold">
          {title}
        </h3>
        {kept && <KeptIn place={kept} />}
      </div>
      <div className="divide-y divide-border border-y border-border">{children}</div>
    </section>
  );
}

/** One setting: what it is, and its control beside it, or below where space is short. */
export function Row({
  title,
  titleId,
  note,
  below = false,
  children,
}: {
  title: string;
  /** For a control that is named by the title. */
  titleId?: string;
  note?: React.ReactNode;
  /** The control needs the full width. */
  below?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="@container py-4">
      <div
        className={cn(
          "flex flex-col gap-3",
          !below && "@md:flex-row @md:items-center @md:justify-between @md:gap-6",
        )}
      >
        <div className="min-w-0">
          <p id={titleId} className="font-medium">
            {title}
          </p>
          {note && <div className="mt-0.5 text-sm text-text-muted">{note}</div>}
        </div>
        {children && <div className={cn("min-w-0", !below && "@md:shrink-0")}>{children}</div>}
      </div>
    </div>
  );
}

/** Something to read, not to change. Beside its name wherever both fit. */
export function FactRow({
  title,
  note,
  value,
}: {
  title: string;
  note?: string;
  value: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-4">
      <div className="min-w-0">
        <p className="font-medium">{title}</p>
        {note && <p className="mt-0.5 text-sm text-text-muted">{note}</p>}
      </div>
      <p className="text-text-muted">{value}</p>
    </div>
  );
}

/** A switch stays at the end of its line on every screen. */
export function SwitchRow({
  title,
  titleId,
  note,
  noteId,
  children,
}: {
  title: string;
  titleId: string;
  note: string;
  noteId: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <div className="min-w-0">
        <p id={titleId} className="font-medium">
          {title}
        </p>
        <p id={noteId} className="mt-0.5 text-sm text-text-muted">
          {note}
        </p>
      </div>
      {children}
    </div>
  );
}

/** To a page of its own, with what is chosen there now. */
export function LinkRow({
  href,
  icon: Icon,
  title,
  note,
  value,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  note: string;
  value?: string | null;
}) {
  return (
    <div>
      <Link
        href={href}
        className="-mx-3 flex min-h-16 items-center gap-4 rounded-xl px-3 py-3.5 outline-none transition-colors duration-150 hover:bg-primary-soft focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        <Icon aria-hidden className="size-5 shrink-0 text-primary-strong" />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{title}</span>
          <span className="block text-sm text-text-muted">{note}</span>
        </span>
        {value && <span className="max-w-[40%] shrink-0 text-right text-sm text-text-muted">{value}</span>}
        <ChevronRight aria-hidden className="size-5 shrink-0 text-text-muted" />
      </Link>
    </div>
  );
}
