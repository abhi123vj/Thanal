"use client";

import { cn } from "cn";
import { ArrowDown, ArrowRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { LogoLockup, LogoMalayalam, LogoSymbol } from "@/components/brand/logo";
import { LanguageSwitch } from "@/components/language-switch";
import { useText } from "@/components/text-provider";
import { getText } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { MotionProvider } from "@/components/ui/motion";
import { LocationPicker } from "@/features/episodes/components/head-map";
import { DimButton } from "./dim-button";
import { LookBack } from "./look-back";
import { Reveal } from "./reveal";
import { TryLogging } from "./try-logging";
import { WhereItHurts } from "./where-it-hurts";

const frame = "mx-auto w-full max-w-[76rem] px-5 sm:px-8 lg:px-10";
const focus = "rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring";
/** Section headings: the display serif, light, never bold. */
const title = "font-display text-[2rem] leading-[1.1] sm:text-[2.6rem] lg:text-[3rem]";
const eyebrow = "text-sm font-medium tracking-[0.08em] text-primary-strong uppercase [:lang(ml)_&]:normal-case [:lang(ml)_&]:tracking-normal";

/**
 * The public page. Its order is the order of a migraine: the attack, the hours after, the
 * months that add up.
 */
export function LandingPage() {
  return (
    <MotionProvider>
      <div className="min-h-dvh">
        <Header />
        <main>
          <Hero />
          <Why />
          <How />
          <Also />
          <Privacy />
          <Questions />
          <Closing />
        </main>
        <Footer />
      </div>
    </MotionProvider>
  );
}

const NAV = [
  ["#how", "landing.nav.how"],
  ["#product", "landing.nav.product"],
  ["#privacy", "landing.nav.privacy"],
  ["#about", "landing.nav.about"],
] as const;

function Header() {
  const { t } = useText();
  // The header's links stay in English in every language: the Malayalam names
  // are too long to sit in one row beside the language and sign-in buttons.
  const en = getText("en").t;
  return (
    // Three columns from 1280 px, so the section links sit in the true middle.
    <header
      className={`${frame} flex min-h-20 items-center justify-between gap-2 py-3 xl:grid xl:grid-cols-[1fr_auto_1fr] xl:gap-6`}
    >
      <Link
        href="/"
        aria-label={t("landing.frontPage")}
        className={`inline-flex min-h-11 shrink-0 items-center xl:justify-self-start ${focus}`}
      >
        <LogoLockup />
      </Link>
      <nav aria-label={t("landing.onThisPage")} className="hidden lg:block">
        <ul className="flex gap-1">
          {NAV.map(([href, label]) => (
            <li key={href}>
              <a
                href={href}
                lang="en"
                className={`inline-flex min-h-11 items-center px-3 whitespace-nowrap text-text-muted transition-colors hover:text-text ${focus}`}
              >
                {en(label)}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex items-center justify-end gap-1 sm:gap-2">
        {/* The page's settings, as two quiet icons, then the way in. */}
        <div className="flex items-center">
          <LanguageSwitch compact />
          <DimButton />
        </div>
        <span aria-hidden className="mx-1 hidden h-6 w-px bg-border md:block" />
        <Link
          href="/login"
          lang="en"
          className={`hidden min-h-11 items-center px-3 whitespace-nowrap hover:underline md:inline-flex ${focus}`}
        >
          {en("auth.signIn")}
        </Link>
        {/* Below 400 px there is no room, and the hero's own button is just below. */}
        <Button asChild variant="brand" className="hidden rounded-full px-4 min-[400px]:inline-flex sm:px-5">
          <Link href="/signup" lang="en">
            {en("landing.getStarted")}
          </Link>
        </Button>
      </div>
    </header>
  );
}

function Hero() {
  const { t } = useText();
  return (
    <section className={`${frame} grid items-center gap-12 pt-6 pb-20 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:pt-14 lg:pb-28`}>
      <div className="max-w-[38rem]">
        <p className={cn(eyebrow, "flex items-center gap-2")}>
          <LogoSymbol small className="size-5" />
          {t("landing.hero.eyebrow")}
        </p>
        <h1 className="font-display mt-5 text-[2.5rem] leading-[1.06] sm:text-[3.4rem] lg:text-[4rem] [:lang(ml)_&]:text-[2.1rem] sm:[:lang(ml)_&]:text-[2.8rem] lg:[:lang(ml)_&]:text-[3.1rem] [:lang(ml)_&]:leading-[1.3]">
          <span className="block">{t("landing.hero.line1")}</span>{" "}
          <span className="block text-primary-strong">{t("landing.hero.line2")}</span>
        </h1>
        <p className="mt-7 max-w-[34rem] text-lg text-text-muted sm:text-xl">{t("landing.hero.text")}</p>
        <div className="mt-9 flex flex-wrap items-center gap-3">
          <Button asChild variant="brand" size="lg" className="min-h-14 rounded-full px-7 text-lg">
            <Link href="/signup">
              {t("landing.hero.cta")} <ArrowRight aria-hidden className="size-5" />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="lg" className="min-h-14 rounded-full px-5 text-lg">
            <a href="#how">
              {t("landing.hero.secondary")} <ArrowDown aria-hidden className="size-5" />
            </a>
          </Button>
        </div>
        <p className="mt-5 text-sm text-text-muted">{t("landing.hero.note")}</p>
        <p className="mt-1 text-sm text-text-muted">
          {t("landing.hero.haveAccount")}{" "}
          <Link href="/login" className={`text-primary-strong underline underline-offset-4 ${focus}`}>
            {t("auth.signIn")}
          </Link>
        </p>
      </div>
      <Reveal delay={0.1}>
        <WhereItHurts />
      </Reveal>
    </section>
  );
}

const BENEFITS = ["less", "clear", "ready"] as const;

/** Why a record is worth keeping, said once and without alarm. */
function Why() {
  const { t } = useText();
  return (
    <section className="border-y border-border bg-sunk">
      <div className={`${frame} py-20 lg:py-28`}>
        <Reveal className="grid gap-8 lg:grid-cols-[1fr_1fr] lg:gap-16">
          <div>
            <p className={eyebrow}>{t("landing.why.eyebrow")}</p>
            <h2 className={cn(title, "mt-4 max-w-[30rem]")}>{t("landing.why.title")}</h2>
          </div>
          <p className="self-end text-lg sm:text-xl lg:pb-2">{t("landing.why.text")}</p>
        </Reveal>
        <ol className="mt-14 grid gap-10 sm:grid-cols-3 sm:gap-8 lg:mt-20">
          {BENEFITS.map((name, i) => (
            <li key={name}>
              <Reveal delay={i * 0.08} className="border-t border-text/25 pt-5">
                <span aria-hidden className="font-display text-3xl text-primary-strong">
                  0{i + 1}
                </span>
                <h3 className="mt-3 text-xl font-semibold">{t(`landing.why.${name}Title`)}</h3>
                <p className="mt-2 text-text-muted">{t(`landing.why.${name}`)}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** The three moments, each beside the part of the app it uses. */
function How() {
  const { t } = useText();
  return (
    <section id="how" className="scroll-mt-4">
      <div className={`${frame} py-20 lg:py-28`}>
        <Reveal>
          <p className={eyebrow}>{t("landing.howItWorks")}</p>
          <h2 className={cn(title, "mt-4 max-w-[40rem]")}>{t("landing.how.title")}</h2>
        </Reveal>

        <div className="mt-16 space-y-24 lg:mt-24 lg:space-y-32">
          <Chapter number={1} when={t("landing.during")} heading={t("landing.duringTitle")} text={t("landing.duringText")}>
            <TryLogging />
          </Chapter>
          <Chapter
            number={2}
            flip
            when={t("landing.eases")}
            heading={t("landing.easesTitle")}
            text={t("landing.easesText")}
          >
            <PlaceDemo />
          </Chapter>
          <div id="product" className="scroll-mt-4">
            <Reveal className="grid gap-6 lg:grid-cols-[5rem_1fr_1fr] lg:gap-10">
              <Numeral value={3} />
              <div>
                <p className="font-medium text-primary-strong">{t("landing.later")}</p>
                <h3 className="font-display mt-2 text-[1.75rem] leading-tight sm:text-[2.1rem]">
                  {t("landing.laterTitle")}
                </h3>
              </div>
              <p className="text-lg text-text-muted lg:pt-8">{t("landing.laterText")}</p>
            </Reveal>
            <Reveal className="mt-10 lg:ml-[7.5rem]">
              <LookBack />
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

function Numeral({ value }: { value: number }) {
  return (
    <span aria-hidden className="font-display block text-6xl leading-none text-primary-strong lg:text-7xl">
      {value}
    </span>
  );
}

function Chapter({
  number,
  when,
  heading,
  text,
  flip = false,
  children,
}: {
  number: number;
  when: string;
  heading: string;
  text: string;
  flip?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-20">
      <Reveal className={cn("grid gap-6 lg:grid-cols-[5rem_1fr] lg:gap-10", flip && "lg:order-2")}>
        <Numeral value={number} />
        <div>
          <p className="font-medium text-primary-strong">{when}</p>
          <h3 className="font-display mt-2 text-[1.75rem] leading-tight sm:text-[2.1rem]">{heading}</h3>
          <p className="mt-4 max-w-[32rem] text-lg text-text-muted">{text}</p>
        </div>
      </Reveal>
      <Reveal delay={0.08} className={cn(flip && "lg:order-1")}>
        {children}
      </Reveal>
    </div>
  );
}

/** The app's own head map, holding its answers only here. */
function PlaceDemo() {
  const { t } = useText();
  const [places, setPlaces] = useState<string[]>(["temple_right", "eye_right"]);
  return (
    <section
      aria-labelledby="place-demo"
      className="mx-auto w-full max-w-[34rem] rounded-[1.75rem] border border-border bg-surface p-5 shadow-soft sm:p-6"
    >
      <h4 id="place-demo" className="mb-3 text-lg font-semibold">
        {t("episode.location")}
      </h4>
      <LocationPicker value={places} onChange={setPlaces} />
      <p className="mt-2 border-t border-border pt-3 text-sm text-text-muted">{t("landing.try.note")}</p>
    </section>
  );
}

const ALSO = ["medication", "calendar", "triggers", "checkIn", "trends", "dark", "language"] as const;

function Also() {
  const { t } = useText();
  return (
    <section className="border-t border-border">
      <div className={`${frame} grid gap-10 py-20 lg:grid-cols-[1fr_2.2fr] lg:gap-16 lg:py-28`}>
        <Reveal>
          <h2 className={title}>{t("landing.alsoTitle")}</h2>
        </Reveal>
        <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {ALSO.map((name) => (
            <div key={name} className="border-t border-border pt-4">
              <dt className="text-lg font-semibold">{t(`landing.also.${name}`)}</dt>
              <dd className="mt-1 text-text-muted">{t(`landing.also.${name}Text`)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

const PROMISES = ["privacyDownload", "privacyDelete", "privacyAsk", "privacyAdvice"] as const;

function Privacy() {
  const { t } = useText();
  return (
    <section id="privacy" className="scroll-mt-4 bg-secondary">
      <div className={`${frame} grid gap-12 py-20 lg:grid-cols-2 lg:gap-20 lg:py-28`}>
        <Reveal>
          <p className={eyebrow}>{t("landing.trustEyebrow")}</p>
          <h2 className={cn(title, "mt-4")}>{t("landing.privacyTitle")}</h2>
          <p className="mt-6 max-w-[34rem] text-lg">{t("landing.privacyText")}</p>
        </Reveal>
        <ul className="self-center">
          {PROMISES.map((key, i) => (
            <li key={key} className="flex gap-4 border-t border-text/20 py-5 text-lg last:border-b">
              <span aria-hidden className="font-display w-6 shrink-0 text-primary-strong">
                {i + 1}
              </span>
              {t(`landing.${key}`)}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const QUESTIONS = ["cost", "install", "offline", "where", "cause"] as const;

function Questions() {
  const { t } = useText();
  return (
    <section id="questions" className={`${frame} grid scroll-mt-4 gap-8 py-20 lg:grid-cols-[1fr_1.6fr] lg:gap-16 lg:py-28`}>
      <h2 className={title}>{t("landing.questions")}</h2>
      <div className="divide-y divide-border border-y border-border">
        {QUESTIONS.map((question) => (
          <details key={question} className="group">
            <summary
              className={`flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-medium [&::-webkit-details-marker]:hidden ${focus}`}
            >
              {t(`landing.faq.${question}Q`)}
              <ChevronDown
                aria-hidden
                className="size-5 shrink-0 text-primary-strong transition-transform duration-300 group-open:rotate-180"
              />
            </summary>
            <p className="max-w-[40rem] pb-6 text-text-muted">{t(`landing.faq.${question}A`)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/** Where the name is explained, under deep green: dark in both themes. */
function Closing() {
  const { t } = useText();
  return (
    <section
      id="about"
      className="scroll-mt-4 overflow-hidden bg-brand-deep text-[#f4efe6] [--brand-leaf:#a9be9c] [--primary-strong:#c9d8bf]"
    >
      <div className={`${frame} grid items-center gap-12 py-20 lg:grid-cols-[1.2fr_1fr] lg:gap-16 lg:py-28`}>
        <Reveal>
          <LogoMalayalam className="h-16 w-auto text-current sm:h-24" />
          <h2 className={cn(title, "mt-8")}>{t("landing.nameTitle")}</h2>
          <p className="mt-5 max-w-[34rem] text-lg text-[#f4efe6]/85">{t("landing.nameText")}</p>
          <Link
            href="/signup"
            className="mt-9 inline-flex min-h-14 items-center gap-2 rounded-full bg-[#f4efe6] px-7 text-lg font-medium text-[#2b3d30] outline-none transition-colors hover:bg-white focus-visible:ring-[3px] focus-visible:ring-[#f4efe6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#2b3d30]"
          >
            {t("landing.hero.cta")} <ArrowRight aria-hidden className="size-5" />
          </Link>
        </Reveal>
        <LogoSymbol className="mx-auto hidden w-full max-w-[20rem] text-current opacity-90 lg:block" />
      </div>
    </section>
  );
}

function Footer() {
  const { t } = useText();
  return (
    <footer className={`${frame} flex flex-col gap-6 py-10 text-sm text-text-muted sm:flex-row sm:items-center sm:justify-between`}>
      <div className="flex items-center gap-4">
        <LogoSymbol small className="size-7 shrink-0" />
        <p className="max-w-[36rem]">{t("landing.footer")}</p>
      </div>
      <nav aria-label={t("landing.footerNav")} className="flex shrink-0 gap-2">
        <a href="#privacy" className={`inline-flex min-h-11 items-center px-2 underline underline-offset-4 ${focus}`}>
          {t("landing.privacy")}
        </a>
        <Link href="/login" className={`inline-flex min-h-11 items-center px-2 text-primary-strong underline underline-offset-4 ${focus}`}>
          {t("auth.signIn")}
        </Link>
      </nav>
    </footer>
  );
}
