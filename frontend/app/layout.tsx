import "./globals.css";
import type { Metadata, Viewport } from "next";
import { I18nProvider } from "@/lib/i18n";
import { Connection } from "@/components/connection";

export const metadata: Metadata = {
  // No title here: each page renders its own <title> (see lib/use-title.tsx).
  description: "Learn. Build. Get mentored. Get certified.",
  applicationName: "BLECA AI",
  icons: { icon: "/icons/icon.svg", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "BLECA", statusBarStyle: "default" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#047857" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><I18nProvider><Connection />{children}</I18nProvider></body>
    </html>
  );
}
