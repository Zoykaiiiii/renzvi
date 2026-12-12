import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Instrument_Sans } from "next/font/google";
import "./globals.css";

// Police de /tarifs et des pages annexes (SIL OFL), hébergée avec le site. La landing charge les siennes (app/page.tsx).
const sans = Instrument_Sans({ subsets: ["latin"], axes: ["wdth"], variable: "--font-instrument-sans" });

export const metadata: Metadata = {
  title: "Folva",
  applicationName: "Folva",
  appleWebApp: { title: "Folva" },
  description: "Tes cours deviennent tes révisions. Ta journée tient sur un seul écran.",
  robots: { index: false }, // à retirer au lancement
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={sans.variable} data-theme-systeme="">
      <body>
        <link rel="stylesheet" href="/dash/session-landing.css" />
        <Script src="/dash/session-landing.js" strategy="afterInteractive" />
        <link rel="stylesheet" href="/dash/language.css" />
        <link rel="stylesheet" href="/cookies.css" />
        <Script src="/cookies.js" strategy="afterInteractive" />
        {children}
        <Script src="/dash/ouvrir-espace.js" strategy="beforeInteractive" />
        <Script src="/dash/language.js" strategy="lazyOnload" />
      </body>
    </html>
  );
}
