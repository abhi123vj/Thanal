import type { Metadata } from "next";
import { headers } from "next/headers";
import { AccountGuard } from "@/features/account/components/account-guard";
import { THEME_SCRIPT } from "@/features/account/components/theme";
import { SessionProvider } from "@/features/auth/components/session-provider";
import { getFirebaseSettings } from "@/server/env";
import "./globals.css";

export const metadata: Metadata = {
  title: "Thanal",
  description: "A personal migraine tracker that stays usable during a migraine.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Reading the request also means settings are read per request, so one image
  // works in every environment.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    // The script below changes <html> before React sees it.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }}
        />
      </head>
      <body>
        <SessionProvider settings={getFirebaseSettings()}>
          <AccountGuard>{children}</AccountGuard>
        </SessionProvider>
      </body>
    </html>
  );
}
