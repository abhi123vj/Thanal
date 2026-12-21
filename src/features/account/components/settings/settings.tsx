"use client";

import { cn } from "cn";
import { ChevronLeft, ChevronRight } from "lucide-react";
import * as m from "motion/react-m";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { Page } from "@/components/page";
import { PageControls } from "@/components/page-controls";
import { useText } from "@/components/text-provider";
import { useSession } from "@/features/auth/components/session-provider";
import { isDeletionUnfinished } from "../../data/removal";
import { Avatar } from "../avatar";
import { AccountSection } from "./account-section";
import { AppearanceSection } from "./appearance-section";
import { DiarySection } from "./diary-section";
import { HelpSection } from "./help-section";
import { PreferencesSection } from "./preferences-section";
import { PrivacySection } from "./privacy-section";
import { ProfileSection } from "./profile-section";
import { SECTION_ICONS, SECTIONS, sectionHref, sectionIn, type SectionId } from "./sections";

const CONTENT: Record<SectionId, React.ComponentType> = {
  profile: ProfileSection,
  preferences: PreferencesSection,
  appearance: AppearanceSection,
  diary: DiarySection,
  privacy: PrivacySection,
  account: AccountSection,
  help: HelpSection,
};

/** From here the list and a section are side by side. Tailwind's lg. */
const wideQuery = "(min-width: 64rem)";
function watchWide(onChange: () => void) {
  const query = window.matchMedia(wideQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
const isWide = () => window.matchMedia(wideQuery).matches;

/**
 * One page for every section, `/settings?section=…` (D-67). Moving between them
 * changes only the address, so it is immediate, Back works, and all of it opens
 * without a connection: the service worker keeps one page per path.
 */
export function Settings() {
  const section = sectionIn(useSearchParams().get("section"));
  const session = useSession();
  const { t } = useText();
  const wide = useSyncExternalStore(watchWide, isWide, () => false);
  // Beside the list, Settings opens on its first setting: Profile has its own way in.
  const shown = section ?? "preferences";
  const Content = CONTENT[shown];
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLElement>(null);

  // On a phone the list and a section replace each other, so the focus must
  // follow. Beside each other, it stays on the link that was chosen.
  const before = useRef(section);
  const openedHere = useRef(false);
  useEffect(() => {
    const previous = before.current;
    if (previous === section) return;
    before.current = section;
    if (section === null) openedHere.current = false;
    window.scrollTo(0, 0);
    if (isWide()) return;
    if (section) heading.current?.focus({ preventScroll: true });
    else list.current?.querySelector<HTMLElement>(`[data-section="${previous}"]`)?.focus();
  }, [section]);

  const open = (event: { preventDefault: () => void }, id: SectionId) => {
    event.preventDefault();
    if (id === section) return;
    // Back should lead from a section to the list, not through every section.
    if (section === null) {
      openedHere.current = true;
      window.history.pushState(null, "", sectionHref(id));
    } else {
      window.history.replaceState(null, "", sectionHref(id));
    }
  };

  if (!session) return null;
  const unfinished = shown !== "privacy" && isDeletionUnfinished(session.id);

  return (
    <Page
      wide
      header={
        <div className="mb-4 flex min-h-11 items-center justify-between gap-2 lg:mb-8 lg:items-start">
          {section && (
            <Link
              href="/settings"
              prefetch={false}
              onNavigate={(event) => {
                event.preventDefault();
                if (openedHere.current) window.history.back();
                else window.history.replaceState(null, "", "/settings");
              }}
              className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg pr-2 text-primary-strong outline-none focus-visible:ring-[3px] focus-visible:ring-ring lg:hidden"
            >
              <ChevronLeft aria-hidden className="size-5" />
              {t("nav.settings")}
            </Link>
          )}
          <h1
            className={cn(
              "font-display text-[1.75rem] leading-tight sm:text-[2rem] lg:text-[2.5rem] [:lang(ml)_&]:text-[1.6rem] lg:[:lang(ml)_&]:text-[2.1rem]",
              section && "max-lg:sr-only",
            )}
          >
            {t("nav.settings")}
          </h1>
          <div className="flex shrink-0 items-center gap-1">
            <PageControls />
          </div>
        </div>
      }
    >
      {unfinished && (
        <p role="alert" className="mb-6 rounded-xl border border-danger p-4">
          {t("account.delete.unfinished")}
        </p>
      )}
      <div className="lg:grid lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:gap-12 xl:grid-cols-[16rem_minmax(0,40rem)] xl:gap-16">
        <nav
          ref={list}
          aria-label={t("settings.label")}
          className={cn("lg:sticky lg:top-8 lg:block lg:self-start", section && "max-lg:hidden")}
        >
          <Link
            href={sectionHref("profile")}
            prefetch={false}
            data-section="profile"
            aria-current={wide && shown === "profile" ? "page" : undefined}
            onNavigate={(event) => open(event, "profile")}
            className="flex min-h-16 items-center gap-3.5 rounded-2xl p-3 outline-none transition-colors duration-150 max-lg:-mx-3 hover:bg-primary-soft focus-visible:ring-[3px] focus-visible:ring-ring lg:aria-[current=page]:bg-primary-soft"
          >
            <Avatar user={session} className="size-14 text-xl lg:size-11 lg:text-base" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-lg font-semibold lg:text-base">
                {session.displayName || t("settings.sections.profile.title")}
              </span>
              <span className="block truncate text-sm text-text-muted">{session.email}</span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0 text-text-muted lg:hidden" />
          </Link>
          <ul className="mt-3 border-t border-border max-lg:divide-y max-lg:divide-border max-lg:border-b lg:space-y-0.5 lg:pt-3">
            {SECTIONS.filter((id) => id !== "profile").map((id) => {
              const Icon = SECTION_ICONS[id];
              return (
                <li key={id}>
                  <Link
                    href={sectionHref(id)}
                    prefetch={false}
                    data-section={id}
                    aria-current={wide && shown === id ? "page" : undefined}
                    onNavigate={(event) => open(event, id)}
                    className="group relative flex items-center gap-4 rounded-xl px-3 outline-none transition-colors duration-150 max-lg:-mx-3 max-lg:min-h-[4.5rem] max-lg:py-3 hover:bg-primary-soft focus-visible:ring-[3px] focus-visible:ring-ring lg:min-h-11 lg:gap-3 lg:py-2 lg:text-text-muted lg:hover:text-text lg:aria-[current=page]:bg-primary-soft lg:aria-[current=page]:font-semibold lg:aria-[current=page]:text-text"
                  >
                    {/* The mark of the section in view, besides its colour and weight. */}
                    <span
                      aria-hidden
                      className="absolute inset-y-2.5 left-0 hidden w-[3px] rounded-full bg-primary-strong lg:group-aria-[current=page]:block"
                    />
                    <Icon aria-hidden className="size-5 shrink-0 text-primary-strong" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium lg:[font-weight:inherit]">
                        {t(`settings.sections.${id}.title`)}
                      </span>
                      <span className="block text-sm text-text-muted lg:hidden">
                        {t(`settings.sections.${id}.note`)}
                      </span>
                    </span>
                    <ChevronRight aria-hidden className="size-5 shrink-0 text-text-muted lg:hidden" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <m.div
          key={shown}
          initial={{ y: 6 }}
          animate={{ y: 0 }}
          className={cn("min-w-0 max-w-[40rem]", !section && "max-lg:hidden")}
        >
          <header className="mb-7">
            <h2
              ref={heading}
              tabIndex={-1}
              className="font-display text-[1.75rem] leading-tight outline-none"
            >
              {t(`settings.sections.${shown}.title`)}
            </h2>
            <p className="mt-1.5 text-text-muted">{t(`settings.sections.${shown}.note`)}</p>
          </header>
          <Content />
        </m.div>
      </div>
    </Page>
  );
}
