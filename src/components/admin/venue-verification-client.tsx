'use client';

import * as React from 'react';
import Link from 'next/link';
import { ShieldCheck, CheckCircle2, AlertTriangle, Save, ExternalLink } from 'lucide-react';
import { Hall, VenueVerificationRecord } from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { formatDateTimeInAppTz } from '@/lib/utils/timezone';

interface VenueVerificationClientProps {
  halls: Hall[];
  initialVerifications: VenueVerificationRecord[];
}

interface DraftChecks {
  addressVerified: boolean;
  ratesVerified: boolean;
  amenitiesVerified: boolean;
  accessibilityVerified: boolean;
  photosVerified: boolean;
  notes: string;
}

export function VenueVerificationClient({
  halls,
  initialVerifications,
}: VenueVerificationClientProps) {
  const [recordsByHall, setRecordsByHall] = React.useState<
    Record<string, VenueVerificationRecord>
  >(() => {
    const map: Record<string, VenueVerificationRecord> = {};
    for (const v of initialVerifications) {
      map[v.hallId] = v;
    }
    return map;
  });

  const [drafts, setDrafts] = React.useState<Record<string, DraftChecks>>(() => {
    const map: Record<string, DraftChecks> = {};
    for (const h of halls) {
      const existing = initialVerifications.find((v) => v.hallId === h.id);
      map[h.id] = {
        addressVerified: existing?.addressVerified ?? false,
        ratesVerified: existing?.ratesVerified ?? false,
        amenitiesVerified: existing?.amenitiesVerified ?? false,
        accessibilityVerified: existing?.accessibilityVerified ?? false,
        photosVerified: existing?.photosVerified ?? false,
        notes: existing?.notes ?? '',
      };
    }
    return map;
  });

  const [savingHallId, setSavingHallId] = React.useState<string | null>(null);
  const [banner, setBanner] = React.useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSave = async (hallId: string, overrideDraft?: DraftChecks) => {
    const draft = overrideDraft || drafts[hallId];
    if (!draft) return;

    setSavingHallId(hallId);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/venue-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hallId, ...draft }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'error', text: data?.error || 'Failed to save verification.' });
        return;
      }
      setRecordsByHall((prev) => ({ ...prev, [hallId]: data.verification }));
      setBanner({
        type: 'success',
        text: `Saved verification for ${data.verification.hallName} (${data.verification.status}).`,
      });
    } catch {
      setBanner({ type: 'error', text: 'Network error while saving verification.' });
    } finally {
      setSavingHallId(null);
    }
  };

  const verifiedCount = halls.filter((h) => recordsByHall[h.id]?.status === 'VERIFIED').length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="civic-card p-4 bg-white border border-[#E5DFD5]">
          <span className="block text-[11px] font-semibold uppercase text-[#615B52]">Total Venues</span>
          <span className="text-2xl font-bold text-[#1C1917]">{halls.length}</span>
        </div>
        <div className="civic-card p-4 bg-white border border-[#E5DFD5]">
          <span className="block text-[11px] font-semibold uppercase text-[#615B52]">Verified</span>
          <span className="text-2xl font-bold text-[#1A3B2B]">{verifiedCount}</span>
        </div>
        <div className="civic-card p-4 bg-white border border-[#E5DFD5]">
          <span className="block text-[11px] font-semibold uppercase text-[#615B52]">Pending / Needs Update</span>
          <span className="text-2xl font-bold text-[#C85A32]">{halls.length - verifiedCount}</span>
        </div>
      </div>

      {banner && (
        <Alert variant={banner.type === 'success' ? 'success' : 'error'}>
          {banner.text}
        </Alert>
      )}

      <div className="space-y-4">
        {halls.map((hall) => {
          const rec = recordsByHall[hall.id];
          const draft = drafts[hall.id];
          const status = rec?.status || 'UNVERIFIED';

          return (
            <div key={hall.id} className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5DFD5] pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-[#1C1917]">{hall.name}</h3>
                    <Badge
                      variant={
                        status === 'VERIFIED'
                          ? 'success'
                          : status === 'NEEDS_UPDATE'
                          ? 'warning'
                          : 'default'
                      }
                    >
                      {status === 'VERIFIED' ? (
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> VERIFIED
                        </span>
                      ) : status === 'NEEDS_UPDATE' ? (
                        <span className="inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> NEEDS UPDATE
                        </span>
                      ) : (
                        'UNVERIFIED'
                      )}
                    </Badge>
                  </div>
                  <p className="text-[#615B52] mt-0.5">
                    {rec
                      ? `Last verified ${formatDateTimeInAppTz(rec.verifiedAt)} by ${rec.verifiedBy}`
                      : 'Not yet verified by staff'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link href={`/halls/${hall.slug}`} target="_blank">
                    <Button type="button" variant="outline" size="sm" className="text-xs gap-1">
                      <ExternalLink className="w-3.5 h-3.5" />
                      Public Page
                    </Button>
                  </Link>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={savingHallId === hall.id}
                    onClick={() => {
                      const allTrue: DraftChecks = {
                        ...draft,
                        addressVerified: true,
                        ratesVerified: true,
                        amenitiesVerified: true,
                        accessibilityVerified: true,
                        photosVerified: true,
                      };
                      setDrafts((prev) => ({ ...prev, [hall.id]: allTrue }));
                      handleSave(hall.id, allTrue);
                    }}
                    className="text-xs gap-1 text-[#1A3B2B] border-[#CDE3D5] bg-[#EBF3EE]"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Verify All 5
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                {(
                  [
                    ['addressVerified', 'Address & District', `${hall.address || hall.location} (${hall.neighborhood})`],
                    ['ratesVerified', 'Hourly Rate', `₹${hall.hourlyRate}/hr • Cap. ${hall.capacity}`],
                    ['amenitiesVerified', 'Amenities', `${hall.amenities.length} listed amenities`],
                    [
                      'accessibilityVerified',
                      'Accessibility',
                      hall.amenities.some((a) => /wheelchair|ramp|access|lift|elevator/i.test(a))
                        ? 'Accessibility features listed'
                        : 'Check accessibility tags',
                    ],
                    ['photosVerified', 'Photos', `${hall.images.length} venue photo(s)`],
                  ] as const
                ).map(([field, title, subtitle]) => (
                  <label
                    key={field}
                    className={`p-3 rounded border cursor-pointer flex flex-col gap-1 transition-colors ${
                      draft[field]
                        ? 'bg-[#EBF3EE] border-[#CDE3D5]'
                        : 'bg-[#FBF9F5] border-[#E5DFD5]'
                    }`}
                  >
                    <span className="flex items-center gap-2 font-bold text-[#1C1917]">
                      <input
                        type="checkbox"
                        checked={draft[field]}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [hall.id]: { ...prev[hall.id], [field]: e.target.checked },
                          }))
                        }
                        className="accent-[#1A3B2B] w-4 h-4"
                      />
                      {title}
                    </span>
                    <span className="text-[11px] text-[#615B52] line-clamp-2">{subtitle}</span>
                  </label>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={draft.notes}
                  onChange={(e) =>
                    setDrafts((prev) => ({
                      ...prev,
                      [hall.id]: { ...prev[hall.id], notes: e.target.value },
                    }))
                  }
                  placeholder="Optional data-quality notes (e.g. confirm wheelchair ramp photo needed)..."
                  className="flex-1 h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={savingHallId === hall.id}
                  onClick={() => handleSave(hall.id)}
                  className="h-9 bg-[#1A3B2B] hover:bg-[#132B20] text-white text-xs gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingHallId === hall.id ? 'Saving...' : 'Save Review'}
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
