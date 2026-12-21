import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Thanal",
  description: "A personal migraine tracker that stays usable during a migraine.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
