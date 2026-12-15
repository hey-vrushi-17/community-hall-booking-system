'use client';

import * as React from 'react';
import { Info } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/language-context';
import { translateVenuePolicy, VENUE_POLICY_UI } from '@/lib/i18n/notices';

interface VenuePoliciesCardProps {
  rulesAndPolicies: string[];
}

export function VenuePoliciesCard({ rulesAndPolicies }: VenuePoliciesCardProps) {
  const { lang } = useLanguage();
  const copy = VENUE_POLICY_UI[lang];

  return (
    <section className="civic-card p-6 bg-white border border-[#E5DFD5] space-y-4">
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-[#1C1917] tracking-tight flex items-center gap-2">
          <Info className="w-5 h-5 text-[#C85A32]" />
          <span>{copy.sectionHeading}</span>
        </h2>
        <p className="text-xs text-[#615B52]">{copy.policyNote}</p>
      </div>
      <ul className="space-y-2 text-xs text-[#615B52] list-disc list-inside leading-relaxed">
        {rulesAndPolicies.map((rule, idx) => (
          <li key={idx}>{translateVenuePolicy(rule, lang)}</li>
        ))}
      </ul>
    </section>
  );
}
