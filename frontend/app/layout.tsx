import "./globals.css";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { I18nProvider } from "@/lib/i18n";
import { Connection } from "@/components/connection";
import { ConfirmProvider } from "@/components/confirm";

// Self-hosted (Latin subset, SIL Open Font License) so builds and first paint never depend
// on a third-party font service. See app/fonts/README.md.
const sans = localFont({
  src: "./fonts/InstrumentSans.woff2", variable: "--font-sans", weight: "400 700", display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "Arial"],
});
const display = localFont({
  src: "./fonts/Fraunces.woff2", variable: "--font-display", weight: "300 700", display: "swap",
  fallback: ["Georgia", "Cambria", "Times New Roman", "serif"],
});

export const metadata: Metadata = {
  // No title here: each page renders its own <title> (see lib/use-title.tsx).
  description: "Personal learning roadmaps, practical courses, mentors and an AI tutor that answers from your course materials, in English or Kiswahili.",
  applicationName: "BLECA AI",
  icons: { icon: "/icons/icon.svg", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "BLECA", statusBarStyle: "default" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#155a44" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body><I18nProvider><ConfirmProvider><Connection />{children}</ConfirmProvider></I18nProvider></body>
    </html>
  );
}
