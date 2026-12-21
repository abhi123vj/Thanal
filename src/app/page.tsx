import type { Metadata } from "next";
import { RedirectSignedIn } from "@/features/auth/components/session-gates";
import { LandingPage } from "@/features/landing/components/landing-page";
import { requestText } from "@/lib/i18n/server";
import { displayLatin, displayMalayalam } from "./fonts";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await requestText();
  return { title: t("landing.title"), description: t("landing.metaDescription") };
}

export default function Introduction() {
  return (
    <>
      <RedirectSignedIn />
      <LandingPage fonts={`${displayLatin.variable} ${displayMalayalam.variable}`} />
    </>
  );
}
