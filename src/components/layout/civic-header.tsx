'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, X, Search, ShieldCheck, LogIn, User, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CivicLogo } from '@/components/ui/civic-logo';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { useSupabaseUser } from '@/lib/supabase/use-user';
import { useLanguage } from '@/lib/i18n/language-context';

export function CivicHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, signOut, isConfigured } = useSupabaseUser();
  const { lang, setLang, t } = useLanguage();

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  React.useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const navLinks = [
    { href: '/', label: t('overview') },
    { href: '/halls', label: t('browseHalls') },
    { href: '/how-it-works', label: t('reviewProcess') },
    { href: '/track', label: t('trackRequest') },
    { href: '/my-requests', label: t('myRequests') },
  ];

  const handleSignOut = async () => {
    await signOut();
    setMobileMenuOpen(false);
    router.refresh();
  };

  const displayName = user?.profile.fullName || user?.email || 'Account';

  return (
    <header className={`border-b sticky top-0 z-40 transition-all duration-200 ${scrolled ? 'border-[#E5DFD5] bg-[#FAF8F4]/92 backdrop-blur-md shadow-sm' : 'border-[#E5DFD5]/70 bg-[#FAF8F4]/95 backdrop-blur-xs'}`}>
      {/* Official Civic Banner */}
      <div className="bg-gradient-to-r from-[#18283E] via-[#193234] to-[#1A3B2B] text-white text-xs py-1.5 px-4">
        <div className="civic-container flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-3.5 w-3.5 text-[#F4915A]" />
            <span className="font-medium tracking-wide text-[11px] sm:text-xs">
              {t('bannerNotice')}
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-4 text-[11px] text-[#D8D1C5]">
            <div className="inline-flex items-center rounded border border-white/20 overflow-hidden" role="group" aria-label="Language selection">
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                  lang === 'en' ? 'bg-white text-[#18283E]' : 'text-white/80 hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('kn')}
                aria-pressed={lang === 'kn'}
                className={`px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                  lang === 'kn' ? 'bg-white text-[#18283E]' : 'text-white/80 hover:text-white'
                }`}
              >
                ಕನ್ನಡ
              </button>
            </div>
            <Link href="/admin" className="text-white hover:text-[#9DD4AE] transition-colors font-semibold">
              {t('staffPortal')}
            </Link>
            <span className="opacity-40">•</span>
            <Link href="/support" className="text-white hover:text-[#9DD4AE] transition-colors">
              Help &amp; Support
            </Link>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="civic-container">
        <div className="flex items-center justify-between h-16 sm:h-18">
          {/* Brand Identity */}
          <Link
            href="/"
            className="flex items-center gap-3 group focus-visible:ring-offset-2"
          >
            <CivicLogo
              size="md"
              variant="civic"
              className="transition-transform duration-200 group-hover:scale-105"
            />
            <div>
              <span className="font-display text-lg font-bold text-[#1C1917] tracking-tight block leading-none">
                CivicSpaces
              </span>
              <span className="text-[11px] text-[#615B52] block font-medium mt-0.5">
                Community Hall Booking &amp; Management
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Main Navigation">
            {navLinks.map((link) => {
              const isActive =
                link.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(link.href) && !link.href.includes('#');

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`px-3.5 py-2 text-sm font-medium rounded-md transition-colors ${
                    isActive
                      ? 'text-[#1A3B2B] bg-[#EBF3EE] font-semibold'
                      : 'text-[#615B52] hover:text-[#1C1917] hover:bg-[#F3EFE8]'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Header Action Buttons */}
          <div className="hidden md:flex items-center gap-2.5">
            {isConfigured && !isLoading && (
              user ? (
                <>
                  <NotificationBell scope="citizen" tone="light" />
                  <Link
                    href="/my-requests"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#EBF3EE] text-[#1A3B2B] text-xs font-semibold hover:bg-[#DDECE3] transition-colors max-w-[180px]"
                    title={user.email}
                  >
                    {user.profile.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={user.profile.avatarUrl}
                        alt={displayName}
                        referrerPolicy="no-referrer"
                        className="h-4 w-4 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <User className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="truncate">{displayName}</span>
                  </Link>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleSignOut}
                    className="gap-1 text-xs text-[#615B52]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
                  </Button>
                </>
              ) : (
                <>
                  <Link href="/login">
                    <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                      <LogIn className="h-3.5 w-3.5" />
                      <span>Sign In</span>
                    </Button>
                  </Link>
                </>
              )
            )}
            <Link href="/halls">
              <Button variant="primary" size="sm" className="gap-2 text-xs">
                <Search className="h-3.5 w-3.5" />
                Find a Hall
              </Button>
            </Link>
          </div>

          {/* Mobile Notification Bell + Hamburger Button */}
          <div className="flex items-center gap-1.5 md:hidden">
            {isConfigured && !isLoading && user && (
              <NotificationBell scope="citizen" tone="light" />
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-md text-[#615B52] hover:text-[#1C1917] hover:bg-[#F3EFE8] focus:outline-none"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <X className="h-6 w-6" />
              ) : (
                <Menu className="h-6 w-6" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#E5DFD5] bg-[#FAF8F4] px-4 pt-3 pb-5 space-y-3 shadow-lg">
          <nav className="flex flex-col space-y-1" aria-label="Mobile Navigation">
            {navLinks.map((link) => {
              const isActive =
                link.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(link.href) && !link.href.includes('#');
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`px-3 py-2 text-sm font-medium rounded-md ${
                    isActive
                      ? 'bg-[#EBF3EE] text-[#1A3B2B] font-semibold'
                      : 'text-[#1C1917] hover:bg-[#F3EFE8]'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Mobile Language & Utility Links */}
          <div className="pt-2 border-t border-[#E5DFD5] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="inline-flex items-center rounded border border-[#CDC5B7] bg-white overflow-hidden" role="group" aria-label="Language selection">
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`px-2.5 py-1 text-xs font-semibold transition-colors ${
                  lang === 'en' ? 'bg-[#1A3B2B] text-white' : 'text-[#615B52] hover:text-[#1C1917]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('kn')}
                aria-pressed={lang === 'kn'}
                className={`px-2.5 py-1 text-xs font-semibold transition-colors ${
                  lang === 'kn' ? 'bg-[#1A3B2B] text-white' : 'text-[#615B52] hover:text-[#1C1917]'
                }`}
              >
                ಕನ್ನಡ
              </button>
            </div>
            <div className="flex items-center gap-3 font-semibold">
              <Link
                href="/support"
                onClick={() => setMobileMenuOpen(false)}
                className="text-[#1A3B2B] hover:underline"
              >
                Help &amp; Support
              </Link>
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="text-[#18283E] hover:underline"
              >
                {t('staffPortal')}
              </Link>
            </div>
          </div>

          <div className="pt-2 border-t border-[#E5DFD5] flex flex-col gap-2">
            {isConfigured && !isLoading && (
              user ? (
                <>
                  <Link
                    href="/my-requests"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-3 py-2 rounded-md bg-[#EBF3EE] text-[#1A3B2B] text-xs font-semibold flex items-center gap-2"
                  >
                    <User className="h-3.5 w-3.5" />
                    <span className="truncate">Signed in as {displayName}</span>
                  </Link>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSignOut}
                    className="w-full justify-center gap-1.5 text-xs"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </Button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                    <Button variant="outline" className="w-full justify-center text-xs">
                      Sign In
                    </Button>
                  </Link>
                  <Link href="/signup" onClick={() => setMobileMenuOpen(false)}>
                    <Button variant="secondary" className="w-full justify-center text-xs">
                      Create Account
                    </Button>
                  </Link>
                </div>
              )
            )}
            <Link href="/halls" onClick={() => setMobileMenuOpen(false)}>
              <Button variant="primary" className="w-full justify-center">
                Browse Halls
              </Button>
            </Link>
            <Link href="/track" onClick={() => setMobileMenuOpen(false)}>
              <Button variant="outline" className="w-full justify-center">
                Track Existing Request
              </Button>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
