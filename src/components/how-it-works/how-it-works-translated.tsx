'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Building2,
  CalendarSearch,
  UserCheck,
  Send,
  ClipboardCheck,
  CalendarCheck,
  ArrowRight,
} from 'lucide-react';
import { useLanguage } from '@/lib/i18n/language-context';
import { STATUS_NOTICES } from '@/lib/i18n/notices';
import { Badge } from '@/components/ui/badge';
import { BookingStatus } from '@/types';

export function HowItWorksTranslatedOverview() {
  const { lang, t } = useLanguage();
  if (lang === 'en') return null;

  const steps = [
    { step: 1, title: t('howStep1Title'), summary: t('howStep1Summary'), icon: Building2, accent: 'bg-[#1A3B2B] text-white' },
    { step: 2, title: t('howStep2Title'), summary: t('howStep2Summary'), icon: CalendarSearch, accent: 'bg-[#1A3B2B] text-white' },
    { step: 3, title: t('howStep3Title'), summary: t('howStep3Summary'), icon: UserCheck, accent: 'bg-[#18283E] text-white' },
    { step: 4, title: t('howStep4Title'), summary: t('howStep4Summary'), icon: Send, accent: 'bg-[#C85A32] text-white' },
    { step: 5, title: t('howStep5Title'), summary: t('howStep5Summary'), icon: ClipboardCheck, accent: 'bg-[#18283E] text-white' },
    { step: 6, title: t('howStep6Title'), summary: t('howStep6Summary'), icon: CalendarCheck, accent: 'bg-[#1A3B2B] text-white' },
  ];

  const statuses: BookingStatus[] = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'];

  return (
    <div className="space-y-10">
      <div className="space-y-3">
        <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded bg-[#EBF3EE] text-[#1A3B2B]">
          {t('howEyebrow')}
        </span>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#1C1917] tracking-tight leading-tight">
          {t('howTitle')}
        </h1>
        <p className="text-sm sm:text-base text-[#4D4841] max-w-3xl leading-relaxed">
          {t('howSubtitle')}
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link
            href="/halls"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#1A3B2B] text-white text-xs sm:text-sm font-semibold hover:bg-[#132B20]"
          >
            <span>{t('browseHalls')}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/my-requests"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#CDC5B7] bg-white text-[#1C1917] text-xs sm:text-sm font-semibold hover:bg-[#F3EFE8]"
          >
            <span>{t('howViewBookings')}</span>
          </Link>
        </div>
      </div>

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-[#1C1917]">{t('howStepsHeading')}</h2>
          <p className="text-xs sm:text-sm text-[#615B52] mt-1">{t('howStepsSubheading')}</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {steps.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.step}
                className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${s.accent}`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="text-[11px] font-bold uppercase text-[#615B52]">
                    Step {s.step}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-[#1C1917]">{s.title}</h3>
                <p className="text-xs text-[#4D4841] leading-relaxed">{s.summary}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#1C1917]">{t('howStatusHeading')}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {statuses.map((st) => {
            const info = STATUS_NOTICES[lang][st];
            return (
              <div
                key={st}
                className="civic-card p-4 bg-white border border-[#E5DFD5] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#1C1917]">{info.label}</span>
                  <Badge status={st} />
                </div>
                <p className="text-xs font-semibold text-[#1A3B2B]">{info.headline}</p>
                <p className="text-xs text-[#615B52] leading-relaxed">{info.description}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
