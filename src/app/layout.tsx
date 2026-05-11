import type { Metadata } from "next";
import { Jost } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import Script from "next/script";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { AppSessionProvider } from "@/components/providers/SessionProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";
import { PWARegister } from "@/components/providers/PWARegister";
import { SmoothScrollProvider } from "@/components/providers/SmoothScrollProvider";

const jostBody = Jost({ subsets: ["latin"], display: "swap", variable: "--font-body" });
const jostDisplay = Jost({ subsets: ["latin"], display: "swap", variable: "--font-display" });
const jostSpecs = Jost({ subsets: ["latin"], display: "swap", variable: "--font-specs" });
const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
const metadataBase = (() => {
  const candidate = process.env.NEXT_PUBLIC_APP_URL?.trim();
  try {
    return new URL(candidate && candidate.length > 0 ? candidate : "https://ilovegadgethub.vercel.app");
  } catch {
    return new URL("https://ilovegadgethub.vercel.app");
  }
})();

export const metadata: Metadata = {
  title: "ilovegadgethub - Specs, Reviews, and Comparisons",
  description: "Comprehensive gadget database, expert reviews, and side-by-side comparison tools.",
  metadataBase,
  alternates: {
    canonical: "/",
    types: {
      "application/rss+xml": "/rss.xml",
    },
  },
  icons: {
    icon: [
      { url: "/icon", type: "image/png" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-icon" }],
  },
  openGraph: {
    type: "website",
    title: "ilovegadgethub",
    description: "Specs, reviews, comparisons, and tech news for smarter gadget decisions.",
    images: [{ url: "/og-default.svg", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "ilovegadgethub",
    description: "Specs, reviews, comparisons, and tech news for smarter gadget decisions.",
    images: ["/og-default.svg"],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${jostBody.variable} ${jostDisplay.variable} ${jostSpecs.variable} font-sans`}>
        <a href="#main-content" className="sr-only focus:not-sr-only">Skip to main content</a>
        <AppSessionProvider>
          <ThemeProvider>
            <SmoothScrollProvider>
              <ToastProvider>{children}</ToastProvider>
            </SmoothScrollProvider>
          </ThemeProvider>
        </AppSessionProvider>
        <PWARegister />
        {gaId ? (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />
            <Script id="ga-init" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${gaId}');`}
            </Script>
          </>
        ) : null}
        <Analytics />
      </body>
    </html>
  );
}

