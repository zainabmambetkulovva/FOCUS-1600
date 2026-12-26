import type { Metadata, Viewport } from "next";
import "katex/dist/katex.min.css";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "BILIORA",
  description: "Персональная образовательная система: SAT, English, Türkçe, 中文, математика, C++ и дисциплина",
  applicationName: "BILIORA",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "BILIORA",
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0E0B2E" },
    { media: "(prefers-color-scheme: light)", color: "#EEF0FF" },
  ],
};

// Тема применяется до первой отрисовки, чтобы не было вспышки.
const themeScript = `(function(){try{var t=localStorage.getItem('focus1600.theme.chosen')==='1'?(localStorage.getItem('focus1600.theme')||'light'):'light';if(t==='system'){t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme='light'}try{if(sessionStorage.getItem('bilora.intro')==='1')document.documentElement.dataset.intro='seen'}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="preload" as="image" href="/lori/logo-lori.webp" />
        <link rel="preload" as="image" href="/lori/lori-body.webp" />
        <link rel="apple-touch-startup-image" href="/icons/icon-512.png" />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
