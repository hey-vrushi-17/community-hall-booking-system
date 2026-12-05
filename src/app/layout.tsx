import type { Metadata } from 'next';
import { Suspense } from 'react';
import './globals.css';
import { CivicHeader } from '@/components/layout/civic-header';
import { CivicFooter } from '@/components/layout/civic-footer';
import { StaffPortalLink } from '@/components/layout/staff-portal-link';
import { CookieConsentBanner } from '@/components/compliance/cookie-consent-banner';
import { Plus_Jakarta_Sans, Fraunces } from "next/font/google";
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
    <html lang="en" data-type="place" className={cn("font-sans", plusJakarta.variable, fraunces.variable)}>
      <head>
        <meta name="page-type" content="place" />
        <meta name="site-kind" content="other" />
        <meta name="page-kind" content="place" />
      </head>
      <body className="min-h-screen flex flex-col bg-[#E0E7FF] text-[#1C1917] selection:bg-[#1A3B2B]/15 selection:text-[#1A3B2B]">
        <Suspense>
          <CivicHeader
            staffPortalSlot={
              <Suspense fallback={null}>
                <StaffPortalLink
                  className="text-white hover:text-[#9DD4AE] transition-colors font-semibold"
                  withSeparator
                />
              </Suspense>
            }
          />
        </Suspense>
        <main className="flex-1">{children}</main>
        <CivicFooter />
        <CookieConsentBanner />
      </body>
    </html>
  );
}
