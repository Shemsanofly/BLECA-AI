import "./globals.css";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { I18nProvider } from "@/lib/i18n";
import { Connection } from "@/components/connection";
import { ConfirmProvider } from "@/components/confirm";
import { DemoBanner } from "@/components/demo-banner";
import { themeScript } from "@/lib/theme";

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
  description: "Personal learning roadmaps, practical courses, mentors and an AI tutor that answers from your course materials and shows its evidence, in English or Kiswahili.",
  applicationName: "BLECA AI",
  icons: { icon: "/icons/icon.svg", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "BLECA", statusBarStyle: "default" },
};
export const viewport: Viewport = {
  width: "device-width", initialScale: 1,
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#155a44" }, { media: "(prefers-color-scheme: dark)", color: "#151412" }],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The theme script adds "dark" to <html> before React loads, so its class can differ.
    <html lang="en" className={`${sans.variable} ${display.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body><I18nProvider><ConfirmProvider><DemoBanner /><Connection />{children}</ConfirmProvider></I18nProvider></body>
    </html>
  );
}
