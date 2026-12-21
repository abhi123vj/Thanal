import type { Metadata } from "next";
import { connection } from "next/server";
import { SessionProvider } from "@/features/auth/components/session-provider";
import { getFirebaseSettings } from "@/server/env";
import "./globals.css";

export const metadata: Metadata = {
  title: "Thanal",
  description: "A personal migraine tracker that stays usable during a migraine.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Settings are read per request, so one image works in every environment.
  await connection();
  return (
    <html lang="en">
      <body>
        <SessionProvider settings={getFirebaseSettings()}>
          {children}
        </SessionProvider>
      </body>
    </html>
  );
}
