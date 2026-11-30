import Link from 'next/link';
import {
  Landmark,
  ArrowRight,
  ShieldCheck,
  Clock,
  CheckCircle2,
  MapPin,
  Phone,
  Mail,
  FileCheck2,
  AlertTriangle,
  Users,
  CalendarCheck,
  Sparkles,
} from 'lucide-react';
import { getAllHallsSafe } from '@/lib/services/hall-service';
import { HallCard } from '@/components/halls/hall-card';
import { Button } from '@/components/ui/button';
import { DataSourceIndicator } from '@/components/ui/datasource-indicator';
import { SITE_CONFIG } from '@/lib/config/site-config';

export const instant = false;

export default async function HomePage() {
  const { halls: allHalls, dbError } = await getAllHallsSafe();
  const featuredHalls = allHalls.filter((h) => h.featured).slice(0, 3);
  const spotlightHall = featuredHalls[0] || allHalls[0] || null;
  const capacities = allHalls.map((h) => h.capacity);
  const minCapacity = capacities.length > 0 ? Math.min(...capacities) : 0;
  const maxCapacity = capacities.length > 0 ? Math.max(...capacities) : 0;
  const uniqueCities = new Set(allHalls.map((h) => h.neighborhood)).size;

  return (
    <div className="space-y-16 md:space-y-24 py-8 md:py-12">
      <div className="civic-container">
        <DataSourceIndicator />
      </div>

      {/* 1. Neon Arcade 3D Hero Section */}
      <section className="civic-container">
        <div
          className="bg-[#090418] bg-linear-to-br from-[#090418] via-[#150936] to-[#0A142E] text-white rounded-3xl p-7 sm:p-11 lg:p-14 relative overflow-hidden border-2 border-[#00F0FF]/45 shadow-[0_24px_60px_rgba(8,3,20,0.55),0_0_40px_rgba(0,240,255,0.22),0_0_70px_rgba(255,43,214,0.18),inset_0_0_36px_rgba(124,58,237,0.25)]"
          style={{
            background: 'linear-gradient(135deg, #090418 0%, #150936 52%, #0A142E 100%)',
          }}
        >
          {/* Neon Arcade 3D Perspective Grid, Horizon Glow & Scanlines */}
          <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
            {/* Ambient Neon Glows */}
            <div className="absolute -top-24 -right-16 w-[28rem] h-[28rem] rounded-full bg-[#FF2BD6]/25 blur-3xl" />
            <div className="absolute -top-20 left-1/4 w-80 h-80 rounded-full bg-[#00F0FF]/18 blur-3xl" />
            <div className="absolute -bottom-24 -left-16 w-96 h-96 rounded-full bg-[#7C3AED]/30 blur-3xl" />

            {/* 3D Perspective Arcade Grid Floor */}
            <div
              className="absolute inset-x-[-20%] bottom-[-35%] h-[78%] opacity-45"
              style={{
                transform: 'perspective(480px) rotateX(64deg)',
                transformOrigin: 'bottom center',
                backgroundImage:
                  'linear-gradient(to right, rgba(0, 240, 255, 0.55) 1.5px, transparent 1.5px), linear-gradient(to bottom, rgba(255, 43, 214, 0.55) 1.5px, transparent 1.5px)',
                backgroundSize: '44px 44px',
                maskImage: 'linear-gradient(to top, rgba(0,0,0,1) 15%, rgba(0,0,0,0) 95%)',
                WebkitMaskImage: 'linear-gradient(to top, rgba(0,0,0,1) 15%, rgba(0,0,0,0) 95%)',
              }}
            />

            {/* Subtle CRT Scanlines */}
            <div
              className="absolute inset-0 opacity-30"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(0deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 3px)',
              }}
            />
          </div>

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Left Copy & CTAs */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#140A30]/85 text-[#00F0FF] text-xs font-semibold tracking-wide border border-[#00F0FF]/50 shadow-[0_0_16px_rgba(0,240,255,0.3)] backdrop-blur-sm">
                <ShieldCheck className="w-3.5 h-3.5 text-[#FF2BD6]" />
                <span>{SITE_CONFIG.divisionName} • Public Booking Portal</span>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl lg:text-[3.25rem] font-bold tracking-tight text-white leading-[1.12] drop-shadow-[0_4px_20px_rgba(0,0,0,0.65)]">
                Community Venues for{' '}
                <span className="bg-gradient-to-r from-[#00F0FF] via-[#FF2BD6] to-[#FFE600] bg-clip-text text-transparent italic font-bold drop-shadow-[0_0_18px_rgba(255,43,214,0.55)]">
                  Gatherings, Meetings
                </span>{' '}
                &amp; Celebrations
              </h1>

              <p className="text-sm sm:text-base text-[#D6CCFF] leading-relaxed max-w-xl">
                Explore public halls and multipurpose centers across our civic districts.
                Check live schedule availability, view transparent rental policies, and submit
                booking requests directly online.
              </p>

              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
                <Link href="/halls">
                  <Button
                    variant="accent"
                    size="lg"
                    className="w-full sm:w-auto gap-2 text-sm font-bold bg-gradient-to-r from-[#FF2BD6] to-[#7C3AED] hover:from-[#FF4AE0] hover:to-[#8B5CF6] text-white border border-[#FF99EE]/60 shadow-[0_5px_0_#4C1D95,0_0_24px_rgba(255,43,214,0.5)] hover:shadow-[0_5px_0_#4C1D95,0_0_32px_rgba(255,43,214,0.75)] active:translate-y-1 active:shadow-[0_1px_0_#4C1D95] transition-all"
                  >
                    <span>Browse Community Halls</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
                <Link href="/request">
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full sm:w-auto text-sm font-semibold text-[#00F0FF] border-[#00F0FF]/60 bg-[#00F0FF]/10 hover:bg-[#00F0FF]/20 hover:text-white shadow-[0_0_16px_rgba(0,240,255,0.22)] backdrop-blur-sm transition-all"
                  >
                    Request a Booking
                  </Button>
                </Link>
                <Link href="/track">
                  <Button
                    variant="ghost"
                    size="lg"
                    className="w-full sm:w-auto text-sm text-[#C4B5FD] hover:text-[#00F0FF] hover:bg-white/10"
                  >
                    Track Request
                  </Button>
                </Link>
              </div>
            </div>

            {/* Right 3D Neon Spotlight Card */}
            <div className="lg:col-span-5">
              {spotlightHall ? (
                <Link
                  href={`/halls/${spotlightHall.slug}`}
                  className="block group rounded-2xl bg-[#120A2C]/80 border border-[#00F0FF]/45 backdrop-blur-md overflow-hidden shadow-[0_22px_50px_rgba(0,0,0,0.65),0_0_28px_rgba(0,240,255,0.22)] hover:border-[#FF2BD6]/80 hover:shadow-[0_24px_55px_rgba(0,0,0,0.75),0_0_36px_rgba(255,43,214,0.35)] lg:[transform:perspective(1000px)_rotateY(-6deg)_rotateX(2deg)] hover:lg:[transform:perspective(1000px)_rotateY(0deg)_rotateX(0deg)] transition-all duration-500"
                >
                  <div className="relative aspect-16/10 overflow-hidden bg-[#0B061D]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={
                        spotlightHall.images[0]?.url ||
                        '/images/halls/community-banquet-hall.jpg'
                      }
                      alt={spotlightHall.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#09041A]/95 via-[#120729]/30 to-transparent" />
                    <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#09041A]/85 text-[#00F0FF] text-[11px] font-semibold backdrop-blur-sm border border-[#00F0FF]/50 shadow-[0_0_12px_rgba(0,240,255,0.35)]">
                      <Sparkles className="w-3 h-3 text-[#FF2BD6]" />
                      <span>Spotlight Venue</span>
                    </div>
                    <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#FFE600] text-[#09041A] text-xs font-extrabold shadow-[0_0_14px_rgba(255,230,0,0.45)]">
                      ₹{spotlightHall.hourlyRate}/hr
                    </div>
                  </div>
                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#C4B5FD]">
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="w-3.5 h-3.5 text-[#FF2BD6] shrink-0" />
                        {spotlightHall.neighborhood}
                      </span>
                      <span className="inline-flex items-center gap-1 shrink-0 font-medium text-white">
                        <Users className="w-3.5 h-3.5 text-[#00F0FF]" />
                        Up to {spotlightHall.capacity}
                      </span>
                    </div>
                    <h2 className="font-display text-lg font-semibold text-white group-hover:text-[#00F0FF] transition-colors leading-snug">
                      {spotlightHall.name}
                    </h2>
                    <div className="flex items-center justify-between pt-1 text-xs text-[#00F0FF] font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarCheck className="w-3.5 h-3.5 text-[#FF2BD6]" />
                        Live schedule available
                      </span>
                      <span className="inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                        Inspect <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              ) : (
                <div className="rounded-2xl bg-[#120A2C]/80 border border-[#00F0FF]/40 backdrop-blur-md p-6 space-y-4 shadow-[0_0_28px_rgba(0,240,255,0.2)] lg:[transform:perspective(1000px)_rotateY(-6deg)_rotateX(2deg)]">
                  <div className="w-11 h-11 rounded-xl bg-[#00F0FF]/15 border border-[#00F0FF]/40 flex items-center justify-center text-[#00F0FF]">
                    <Landmark className="w-6 h-6" />
                  </div>
                  <h2 className="font-display text-xl font-semibold text-white">
                    Equitable Public Access
                  </h2>
                  <p className="text-xs text-[#D6CCFF] leading-relaxed">
                    All municipal halls follow transparent hourly rates, conflict-checked scheduling, and clear civic review timelines.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Neon Arcade Stat Strip */}
          <div className="mt-10 pt-8 border-t border-[#00F0FF]/25 grid grid-cols-2 md:grid-cols-4 gap-6 relative z-10">
            {[
              {
                value: dbError ? 'Setup Needed' : `${allHalls.length} Venues`,
                label: dbError ? 'Apply SQL migrations' : `Across ${uniqueCities} Cities & Districts`,
              },
              {
                value: allHalls.length > 0 ? `${minCapacity}–${maxCapacity.toLocaleString('en-IN')}` : '—',
                label: 'Guest Occupancy Capacities',
              },
              { value: 'Verified Slots', label: 'Conflict-Checked Approvals' },
              { value: '2 Business Days', label: 'Standard Review Turnaround' },
            ].map(({ value, label }) => (
              <div key={label} className="group">
                <span className="block font-display text-2xl font-semibold text-white group-hover:text-[#00F0FF] group-hover:drop-shadow-[0_0_10px_rgba(0,240,255,0.65)] transition-all duration-200">
                  {value}
                </span>
                <span className="text-xs text-[#B8A9E8] leading-snug">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Featured Community Halls */}
      <section className="civic-container space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DFD5] pb-5">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-[#C85A32] mb-1.5">
              Featured Venues
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917] tracking-tight">
              Public Community Facilities
            </h2>
          </div>
          <Link href="/halls">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              <span>View All {allHalls.length > 0 ? allHalls.length : ''} Halls</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>

        {dbError ? (
          <div className="civic-card p-8 bg-white border border-[#FECDCA] text-center space-y-3">
            <AlertTriangle className="w-10 h-10 text-[#B42318] mx-auto" />
            <h3 className="text-base font-bold text-[#1C1917]">
              Database Initialization Required
            </h3>
            <p className="text-xs text-[#615B52] max-w-lg mx-auto leading-relaxed">
              Supabase environment credentials are configured, but the community hall tables are not yet initialized in your database. Run the SQL files in <code className="font-mono bg-[#F3EFE8] px-1 rounded">supabase/migrations/</code> (and optionally <code className="font-mono bg-[#F3EFE8] px-1 rounded">supabase/seed.sql</code> for sample venues) to activate live listings.
            </p>
          </div>
        ) : featuredHalls.length === 0 ? (
          <div className="civic-card p-8 bg-white border border-[#E5DFD5] text-center text-xs text-[#615B52]">
            No featured community halls are currently published. Browse the full directory or sign in as an administrator to add facilities.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredHalls.map((hall) => (
              <HallCard key={hall.id} hall={hall} />
            ))}
          </div>
        )}
      </section>

      {/* 3. How Booking Requests Are Reviewed */}
      <section id="how-it-works" className="bg-gradient-to-b from-[#F3EFE8] to-[#EDE7DC] border-y border-[#E5DFD5] py-16 md:py-20">
        <div className="civic-container space-y-12">
          <div className="max-w-2xl space-y-2.5">
            <span className="text-xs font-bold uppercase tracking-widest text-[#1A3B2B] flex items-center gap-2">
              <span className="inline-block w-6 h-px bg-[#1A3B2B]" />
              Transparency &amp; Process
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917] tracking-tight">
              How a Booking Request Is Reviewed
            </h2>
            <p className="text-sm text-[#615B52] leading-relaxed">
              We uphold an equitable, transparent reservation process for all civic residents and
              organizations. Submitting a request enters the review queue and does not lock a venue until approved:
            </p>
          </div>

          {/* Step cards with connecting line on desktop */}
          <div className="relative grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="hidden md:block absolute top-[2.25rem] left-[calc(12.5%+1.125rem)] right-[calc(12.5%+1.125rem)] h-px bg-gradient-to-r from-[#1A3B2B]/25 via-[#C85A32]/35 to-[#1A3B2B]/25 z-0" />

            {[
              {
                step: 1,
                title: 'Browse & Select',
                body: 'Filter halls by date, capacity, location, and amenities to find a suitable space for your gathering.',
                footer: 'Inspect capacity & transit access',
                color: 'bg-[#1A3B2B] text-white',
                ring: 'ring-4 ring-[#FAF8F4]',
              },
              {
                step: 2,
                title: 'Check Schedule & Submit',
                body: 'Verify availability against approved events and maintenance closures, then submit your event request as PENDING.',
                footer: 'Generates a tracking reference code',
                color: 'bg-[#1A3B2B] text-white',
                ring: 'ring-4 ring-[#FAF8F4]',
              },
              {
                step: 3,
                title: 'Administrative Review',
                body: 'Facility coordinators verify capacity, rules, and prevent overlapping approvals via database-level locks.',
                footer: 'Reviewed within 2 business days',
                color: 'bg-[#C85A32] text-white',
                ring: 'ring-4 ring-[#FAF8F4]',
              },
              {
                step: 4,
                title: 'Approval & Confirmation',
                body: 'Once approved, your slot is locked on the public calendar and recorded in your account and tracking page.',
                footer: 'Approved slot blocks future requests',
                color: 'bg-[#1A3B2B] text-white',
                ring: 'ring-4 ring-[#FAF8F4]',
              },
            ].map(({ step, title, body, footer, color, ring }) => (
              <div
                key={step}
                className="relative z-10 civic-card bg-white border border-[#E5DFD5] p-6 flex flex-col justify-between hover:shadow-lg hover:-translate-y-1 transition-all duration-200"
              >
                <div>
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm mb-4 ${color} ${ring} shadow-sm`}>
                    {step}
                  </div>
                  <h3 className="text-base font-bold text-[#1C1917] mb-2">{title}</h3>
                  <p className="text-xs text-[#615B52] leading-relaxed">{body}</p>
                </div>
                <div className="mt-5 pt-3 border-t border-[#E5DFD5] text-[11px] font-medium text-[#8A8275]">
                  {footer}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Core Public Policy & Information */}
      <section id="policies" className="civic-container">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          <div className="civic-card p-6 bg-white border border-[#E5DFD5] border-t-2 border-t-[#C85A32] space-y-3 hover:shadow-md transition-shadow">
            <div className="w-9 h-9 rounded-lg bg-[#FAEEE8] text-[#C85A32] flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-[#1C1917]">Municipal Quiet Hours</h3>
            <p className="text-xs text-[#615B52] leading-relaxed">
              Community halls observe evening curfews and operating hours listed per venue. Amplified sound must conclude on schedule to respect nearby neighborhoods.
            </p>
          </div>

          <div className="civic-card p-6 bg-white border border-[#E5DFD5] border-t-2 border-t-[#1A3B2B] space-y-3 hover:shadow-md transition-shadow">
            <div className="w-9 h-9 rounded-lg bg-[#EBF3EE] text-[#1A3B2B] flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-[#1C1917]">Cleaning &amp; Waste Protocols</h3>
            <p className="text-xs text-[#615B52] leading-relaxed">
              Venues are supplied clean and must be restored prior to handover. Waste sorting and zero single-use plastic policies apply where designated.
            </p>
          </div>

          <div className="civic-card p-6 bg-white border border-[#E5DFD5] border-t-2 border-t-[#18283E] space-y-3 hover:shadow-md transition-shadow">
            <div className="w-9 h-9 rounded-lg bg-[#EDF3FA] text-[#18283E] flex items-center justify-center">
              <FileCheck2 className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-[#1C1917]">Non-Profit &amp; Civic Support</h3>
            <p className="text-xs text-[#615B52] leading-relaxed">
              Registered community organizations and neighborhood groups can note civic fee concessions in their booking request for coordinator review.
            </p>
          </div>
        </div>
      </section>

      {/* 5. Configurable Support Help Desk */}
      <section className="civic-container">
        <div className="civic-card p-8 sm:p-10 bg-gradient-to-br from-[#F3EFE8] to-[#EAE4DB] border border-[#E5DFD5] rounded-2xl">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            <div className="space-y-3">
              <span className="text-xs font-bold uppercase tracking-widest text-[#C85A32]">
                Need Assistance?
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917] tracking-tight">
                {SITE_CONFIG.divisionName} Help Desk
              </h2>
              <p className="text-xs sm:text-sm text-[#615B52] leading-relaxed">
                Facility coordinators are available to answer questions about hall specifications,
                accessible entry, and community reservation policies. Contact details are configurable per deployment.
              </p>
            </div>

            <div className="bg-white p-6 rounded-xl border border-[#E5DFD5] shadow-xs space-y-3.5 text-xs text-[#1C1917]">
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-md bg-[#FAEEE8] flex items-center justify-center shrink-0">
                  <MapPin className="w-3.5 h-3.5 text-[#C85A32]" />
                </div>
                <span>
                  <strong>Office:</strong> {SITE_CONFIG.supportOffice}
                </span>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-md bg-[#EBF3EE] flex items-center justify-center shrink-0 mt-0.5">
                  <Phone className="w-3.5 h-3.5 text-[#1A3B2B]" />
                </div>
                <span>
                  <strong>Phone:</strong>{' '}
                  <a href="tel:+918123624522" className="hover:text-[#1A3B2B] transition-colors block">+91 81236 24522</a>
                  <a href="tel:+919880762623" className="hover:text-[#1A3B2B] transition-colors block">+91 98807 62623</a>
                </span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-md bg-[#EBF3EE] flex items-center justify-center shrink-0">
                  <Mail className="w-3.5 h-3.5 text-[#1A3B2B]" />
                </div>
                <span>
                  <strong>Email:</strong>{' '}
                  <a href="mailto:vrushijain1008@gmail.com" className="hover:text-[#1A3B2B] transition-colors break-all">vrushijain1008@gmail.com</a>
                </span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-md bg-[#EBF3EE] flex items-center justify-center shrink-0">
                  <Clock className="w-3.5 h-3.5 text-[#1A3B2B]" />
                </div>
                <span>
                  <strong>Hours:</strong> {SITE_CONFIG.supportHours}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
