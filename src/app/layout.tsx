import type { Metadata } from 'next';
import { Suspense } from 'react';
import './globals.css';
import { CivicHeader } from '@/components/layout/civic-header';
import { CivicFooter } from '@/components/layout/civic-footer';
import { CookieConsentBanner } from '@/components/compliance/cookie-consent-banner';
import { HallAssistantWidget } from '@/components/chat/hall-assistant-widget';
import { LanguageProvider } from '@/lib/i18n/language-context';
import { Plus_Jakarta_Sans, Fraunces, Noto_Sans_Devanagari } from "next/font/google";
import { cn } from "@/lib/utils";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
});

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-display',
  weight: ['500', '600', '700'],
});

const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari', 'latin'],
  variable: '--font-devanagari',
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'CivicSpaces | Municipal Community Hall Booking & Management',
  description:
    'Browse municipal community halls, check real-time schedule availability, and submit booking requests for civic and community events.',
  keywords: [
    'community hall booking',
    'civic venue rental',
    'municipal event spaces',
    'neighborhood meeting halls',
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-type="place" className={cn("font-sans", plusJakarta.variable, fraunces.variable, notoDevanagari.variable)}>
      <head>
        <meta name="page-type" content="place" />
        <meta name="site-kind" content="other" />
        <meta name="page-kind" content="place" />
      </head>
      <body className="min-h-screen flex flex-col bg-[#E0E7FF] text-[#1C1917] selection:bg-[#1A3B2B]/15 selection:text-[#1A3B2B]">
        <LanguageProvider>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-md focus:bg-[#1A3B2B] focus:text-white focus:text-xs focus:font-bold"
          >
            Skip to main content
          </a>
          <Suspense>
            <CivicHeader />
          </Suspense>
          <main id="main-content" className="flex-1" tabIndex={-1}>
            {children}
          </main>
          <CivicFooter />
          <CookieConsentBanner />
          <HallAssistantWidget />
        </LanguageProvider>
      </body>
    </html>
  );
}
