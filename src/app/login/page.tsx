import { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Landmark } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { sanitizeRedirectPath } from '@/lib/auth/redirect';
import { CitizenAuthCard } from '@/components/auth/citizen-auth-card';

export const metadata: Metadata = {
  title: 'Sign In | CivicSpaces',
  description: 'Sign in to your CivicSpaces account.',
};

export const instant = false;

interface LoginPageProps {
  searchParams: Promise<{ next?: string; authError?: string }>;
}

async function LoginContent({ searchParams }: LoginPageProps) {
  const { next, authError } = await searchParams;
  const safeNext = sanitizeRedirectPath(next, '/my-requests');

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        redirect(safeNext);
      }
    }
  }

  return (
    <CitizenAuthCard
      initialMode="signin"
      redirectTo={safeNext}
      authErrorParam={authError}
    />
  );
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <div className="min-h-[calc(100vh-56px)] flex">
      {/* ── Left brand panel (hidden on mobile) ── */}
      <div className="hidden lg:flex lg:w-5/12 xl:w-2/5 bg-[#1A3B2B] flex-col justify-between p-12 relative overflow-hidden">
        {/* Background texture blobs */}
        <div className="absolute -top-20 -left-20 w-72 h-72 rounded-full bg-white/5 blur-3xl pointer-events-none animate-welcome-float" />
        <div className="absolute bottom-10 right-[-60px] w-96 h-96 rounded-full bg-[#C85A32]/15 blur-3xl pointer-events-none animate-welcome-float" style={{ animationDelay: '1.5s' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-5 pointer-events-none">
          <Landmark className="w-80 h-80 text-white" />
        </div>

        {/* Logo */}
        <div className="relative z-10 animate-welcome-fade-up">
          <Link href="/" className="inline-flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center group-hover:bg-white/15 transition-colors animate-welcome-pop">
              <Landmark className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-white font-bold text-lg block leading-tight tracking-tight">
                CivicSpaces
              </span>
              <span className="text-white/50 text-xs block">Community Hall Booking</span>
            </div>
          </Link>
        </div>

        {/* Centre copy */}
        <div className="relative z-10 space-y-6">
          <div className="space-y-4 animate-welcome-fade-up" style={{ animationDelay: '120ms' }}>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[#9DD4AE] text-xs font-semibold tracking-wide">
              <span className="w-1.5 h-1.5 rounded-full bg-[#9DD4AE] animate-pulse" />
              Welcome to CivicSpaces
            </span>
            <h1 className="text-3xl xl:text-4xl font-bold text-white leading-tight tracking-tight">
              Book community<br />
              halls <span className="text-[#9DD4AE]">the easy way.</span>
            </h1>
            <p className="text-white/60 text-sm leading-relaxed max-w-xs">
              Submit requests, track approvals, and manage your community hall
              reservations — all in one place.
            </p>
          </div>

          <ul className="space-y-3">
            {[
              'Live availability calendar',
              'Reference-code booking tracking',
              'Transparent 2-day review process',
            ].map((point, index) => (
              <li
                key={point}
                className="flex items-center gap-2.5 text-sm text-white/80 animate-welcome-fade-up"
                style={{ animationDelay: `${220 + index * 90}ms` }}
              >
                <span className="w-5 h-5 rounded-full bg-[#9DD4AE]/20 border border-[#9DD4AE]/30 flex items-center justify-center shrink-0">
                  <svg className="w-3 h-3 text-[#9DD4AE]" fill="none" viewBox="0 0 12 12">
                    <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>

        {/* Footer note */}
        <div className="relative z-10 text-white/30 text-xs">
          Municipal Facilities Division
        </div>
      </div>

      {/* ── Right sign-in panel ── */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 bg-[#EEF2FF]">
        {/* Mobile-only logo */}
        <div className="lg:hidden mb-8">
          <Link href="/" className="inline-flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#1A3B2B] flex items-center justify-center">
              <Landmark className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-[#1C1917] text-base">CivicSpaces</span>
          </Link>
        </div>

        <div className="w-full max-w-sm">
          {/* Heading above the card */}
          <div className="mb-6 text-center lg:text-left animate-welcome-fade-up">
            <h2 className="text-2xl font-bold text-[#1C1917] tracking-tight">Welcome back</h2>
            <p className="text-sm text-[#615B52] mt-1">
              Sign in to manage your bookings.{' '}
              <Link href="/signup" className="text-[#1A3B2B] font-semibold hover:underline">
                New here?
              </Link>
            </p>
          </div>

          <Suspense
            fallback={
              <div className="bg-white rounded-2xl border border-indigo-100 p-8 text-center text-xs text-[#615B52] shadow-sm">
                Loading…
              </div>
            }
          >
            <LoginContent searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
