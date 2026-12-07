import { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { getAdminSession, isDemoAdminEnabled } from '@/lib/auth/admin-auth';
import { CivicLogo } from '@/components/ui/civic-logo';
import { AdminLoginClient } from './admin-login-client';

export const metadata: Metadata = {
  title: 'Administrator Sign In | CivicSpaces',
  description: 'Municipal Facilities Administration sign-in portal.',
};

export const instant = false;

export default async function AdminLoginPage() {
  const session = await getAdminSession();
  if (session.isAuthenticated) {
    redirect('/admin');
  }

  return (
    <div className="min-h-[calc(100vh-56px)] flex">
      {/* ── Left Administrator Brand & Security Panel (desktop) ── */}
      <div className="hidden lg:flex lg:w-5/12 xl:w-2/5 bg-[#18283E] flex-col justify-between p-12 relative overflow-hidden">
        {/* Ambient animated background blobs */}
        <div className="absolute -top-24 -left-24 w-80 h-80 rounded-full bg-[#C85A32]/15 blur-3xl pointer-events-none animate-welcome-float" />
        <div
          className="absolute bottom-8 right-[-70px] w-96 h-96 rounded-full bg-[#2B4C7E]/30 blur-3xl pointer-events-none animate-welcome-float"
          style={{ animationDelay: '1.8s' }}
        />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.04] pointer-events-none">
          <ShieldCheck className="w-80 h-80 text-white" />
        </div>

        {/* Brand header */}
        <div className="relative z-10 animate-welcome-fade-up">
          <Link href="/" className="inline-flex items-center gap-3 group">
            <CivicLogo
              size="md"
              variant="glass"
              className="group-hover:bg-white/15 transition-colors animate-welcome-pop"
            />
            <div>
              <span className="text-white font-bold text-lg block leading-tight tracking-tight">
                CivicSpaces
              </span>
              <span className="text-white/50 text-xs block">
                Facilities Administration
              </span>
            </div>
          </Link>
        </div>

        {/* Center messaging */}
        <div className="relative z-10 space-y-6">
          <div
            className="space-y-4 animate-welcome-fade-up"
            style={{ animationDelay: '120ms' }}
          >
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[#F4A688] text-xs font-semibold tracking-wide">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C85A32] animate-pulse" />
              Administrator Portal
            </span>
            <h1 className="text-3xl xl:text-4xl font-bold text-white leading-tight tracking-tight">
              Command center for<br />
              municipal <span className="text-[#F4A688]">civic spaces.</span>
            </h1>
            <p className="text-white/65 text-sm leading-relaxed max-w-xs">
              Review booking requests, manage hall availability, and oversee
              facility schedules with full audit accountability.
            </p>
          </div>

          <ul className="space-y-3">
            {[
              'Approve & schedule community hall bookings',
              'Manage halls, maintenance & compliance',
              'Protected by strict administrator-only access',
            ].map((point, index) => (
              <li
                key={point}
                className="flex items-center gap-2.5 text-sm text-white/80 animate-welcome-fade-up"
                style={{ animationDelay: `${220 + index * 90}ms` }}
              >
                <span className="w-5 h-5 rounded-full bg-[#C85A32]/20 border border-[#C85A32]/40 flex items-center justify-center shrink-0">
                  <svg className="w-3 h-3 text-[#F4A688]" fill="none" viewBox="0 0 12 12">
                    <path
                      d="M2 6l3 3 5-5"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>

        {/* Footer */}
        <div className="relative z-10 text-white/35 text-xs">
          Municipal Facilities Division · Authorized Access Only
        </div>
      </div>

      {/* ── Right Sign-In Panel ── */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 bg-[#FBF9F5] relative overflow-hidden">
        <div className="absolute -top-28 -right-28 w-72 h-72 rounded-full bg-[#1A3B2B]/[0.04] blur-3xl pointer-events-none" />
        <div className="absolute -bottom-28 -left-28 w-72 h-72 rounded-full bg-[#C85A32]/[0.05] blur-3xl pointer-events-none" />

        {/* Mobile logo */}
        <div className="lg:hidden mb-8 relative z-10 animate-welcome-fade-up">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <CivicLogo size="sm" variant="admin" />
            <div>
              <span className="font-bold text-[#1C1917] text-base block leading-none">
                CivicSpaces
              </span>
              <span className="text-[11px] text-[#615B52]">Admin Portal</span>
            </div>
          </Link>
        </div>

        <div className="w-full max-w-md relative z-10">
          <AdminLoginClient demoEnabled={isDemoAdminEnabled()} />
        </div>
      </div>
    </div>
  );
}
