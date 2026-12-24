import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { LanguageProvider } from "@/components/text-provider";
import { AccountGuard } from "@/features/account/components/account-guard";
import { THEME_SCRIPT } from "@/features/account/components/theme";
import { SessionProvider } from "@/features/auth/components/session-provider";
import { ServiceWorker } from "@/features/offline/components/service-worker";
import { DISPLAY_SCRIPT } from "@/lib/display";
import { requestClock, requestLocale, requestText } from "@/lib/i18n/server";
import { getFirebaseSettings } from "@/server/env";
import { displayLatin, displayMalayalam, latin, malayalam } from "./fonts";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await requestText();
  return {
    title: t("app.name"),
    description: t("app.description"),
    appleWebApp: { capable: true, title: t("app.name"), statusBarStyle: "default" },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4efe6" },
    { media: "(prefers-color-scheme: dark)", color: "#1a1a16" },
  ],
  // Text enlargement must keep working (NFR-2).
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Reading the request also means settings are read per request, so one image
  // works in every environment.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const locale = await requestLocale();
  const clock = await requestClock();
  return (
    // The script below changes <html> before React sees it, and a page kept
    // offline may be in the other language until the provider corrects lang.
    <html
      lang={locale}
      className={`${latin.variable} ${malayalam.variable} ${displayLatin.variable} ${displayMalayalam.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: `${THEME_SCRIPT}${DISPLAY_SCRIPT}` }}
        />
      </head>
      <body>
        <LanguageProvider initial={locale} initialClock={clock}>
          <SessionProvider settings={getFirebaseSettings()}>
            <AccountGuard>{children}</AccountGuard>
          </SessionProvider>
          <ServiceWorker />
        </LanguageProvider>
      </body>
    </html>
  );
}
