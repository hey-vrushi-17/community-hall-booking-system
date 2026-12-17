'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, ClipboardList, LogIn } from 'lucide-react';
import { useSupabaseUser } from '@/lib/supabase/use-user';

const PRIMARY_LINK_CLASS =
  'inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#1A3B2B] px-6 py-3 text-base font-medium text-white shadow-xs motion-safe:transition-colors hover:bg-[#132B20] active:bg-[#0E2017] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A3B2B]';

const OUTLINE_LINK_CLASS =
  'inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-[#B5AC9D] bg-white px-6 py-3 text-base font-medium text-[#1C1917] motion-safe:transition-colors hover:bg-[#F3EFE8] hover:border-[#8A8275] active:bg-[#EAE4DB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A3B2B]';

export function HowItWorksHeroActions() {
  const { user, isLoading, isConfigured } = useSupabaseUser();

  return (
    <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-2">
      <Link href="/halls" className={PRIMARY_LINK_CLASS}>
        <span>Browse halls</span>
        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
      </Link>

      {isConfigured && isLoading ? (
        <span
          role="status"
          aria-live="polite"
          className="inline-flex w-full sm:w-auto min-w-[168px] items-center justify-center rounded-lg border border-[#CDC5B7] bg-white/80 px-6 py-3 text-base font-medium text-[#59534A]"
        >
          Checking sign-in status…
        </span>
      ) : user ? (
        <Link href="/my-requests" className={OUTLINE_LINK_CLASS}>
          <ClipboardList className="w-4 h-4 shrink-0 text-[#1A3B2B]" aria-hidden="true" />
          <span>View my bookings</span>
        </Link>
      ) : (
        <Link href="/login?next=%2Fhalls" className={OUTLINE_LINK_CLASS}>
          <LogIn className="w-4 h-4 shrink-0 text-[#1A3B2B]" aria-hidden="true" />
          <span>Sign in to book</span>
        </Link>
      )}
    </div>
  );
}
