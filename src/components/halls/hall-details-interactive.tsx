'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { Hall } from '@/types';
import { Button } from '@/components/ui/button';
import { AvailabilityChecker, AvailabilityHallOption } from './availability-checker';
import { BookingRequestModal } from './booking-request-modal';
import { getAppTodayDateString } from '@/lib/utils/timezone';
import { useSupabaseUser } from '@/lib/supabase/use-user';
import { loadBookingDraft, saveBookingDraft } from '@/lib/utils/booking-draft';

export interface HallDetailsInteractiveProps {
  hall: Hall;
  halls?: AvailabilityHallOption[];
  initialDateParam?: string;
}

export function HallDetailsInteractive({
  hall,
  halls,
  initialDateParam,
}: HallDetailsInteractiveProps) {
  const router = useRouter();
  const { user, isLoading: isAuthLoading, isConfigured: isSupabaseReady } = useSupabaseUser();

  const defaultDate =
    initialDateParam && /^\d{4}-\d{2}-\d{2}$/.test(initialDateParam)
      ? initialDateParam
      : getAppTodayDateString();

  const [initialDraft] = React.useState(() => loadBookingDraft(hall.id));
  const [modalOpen, setModalOpen] = React.useState(false);
  const [dismissedAutoOpen, setDismissedAutoOpen] = React.useState(false);
  const [selectedDate, setSelectedDate] = React.useState(
    initialDraft?.bookingDate || defaultDate
  );
  const [selectedStart, setSelectedStart] = React.useState(
    initialDraft?.startTime || '10:00'
  );
  const [selectedEnd, setSelectedEnd] = React.useState(
    initialDraft?.endTime || '16:00'
  );

  const hasBookParam =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('book') === '1';
  const shouldAutoOpen =
    hasBookParam &&
    !dismissedAutoOpen &&
    (!isSupabaseReady || (!isAuthLoading && Boolean(user)));
  const isModalOpen = modalOpen || shouldAutoOpen;

  const startBookingFlow = (
    date: string,
    startTime: string,
    endTime: string,
    selectedHallId?: string
  ) => {
    const targetHallId = selectedHallId || hall.id;
    const isOtherHall = targetHallId !== hall.id;
    const otherHall = isOtherHall ? halls?.find((h) => h.id === targetHallId) : undefined;

    if (isOtherHall) {
      const params = new URLSearchParams({
        hallId: targetHallId,
        date,
        startTime,
        endTime,
      });
      const targetUrl = `/request?${params.toString()}`;
      saveBookingDraft({
        hallId: targetHallId,
        hallSlug: otherHall?.slug,
        bookingDate: date,
        startTime,
        endTime,
      });
      if (isSupabaseReady && !isAuthLoading && !user) {
        router.push(`/login?next=${encodeURIComponent(targetUrl)}`);
        return;
      }
      router.push(targetUrl);
      return;
    }

    if (isSupabaseReady && !isAuthLoading && !user) {
      saveBookingDraft({
        hallId: hall.id,
        hallSlug: hall.slug,
        bookingDate: date,
        startTime,
        endTime,
      });
      router.push(`/login?next=${encodeURIComponent(`/halls/${hall.slug}?book=1`)}`);
      return;
    }

    setSelectedDate(date);
    setSelectedStart(startTime);
    setSelectedEnd(endTime);
    setModalOpen(true);
  };

  const handleSelectSlot = (
    date: string,
    startTime: string,
    endTime: string,
    selectedHallId?: string
  ) => {
    startBookingFlow(date, startTime, endTime, selectedHallId);
  };

  return (
    <div className="space-y-8">
      <div className="civic-card p-6 bg-[#FBF9F5] border border-[#E5DFD5] flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <span className="text-xs font-semibold text-[#C85A32] uppercase tracking-wider block">
            Public Reservation Service
          </span>
          <h3 className="text-xl font-bold text-[#1C1917]">
            Ready to Request {hall.name}?
          </h3>
          <p className="text-xs text-[#615B52] max-w-lg leading-relaxed">
            Verify schedule availability below or submit a preliminary booking request directly.
            All requests begin as PENDING and are assigned a unique reference code for review.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <Button
            variant="primary"
            size="lg"
            disabled={!hall.isActive}
            onClick={() => startBookingFlow(selectedDate, selectedStart, selectedEnd)}
            className="gap-2 text-sm shadow-sm"
          >
            <span>{hall.isActive ? 'Request Booking' : 'Facility Archived'}</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <AvailabilityChecker
        hallId={hall.id}
        hallName={hall.name}
        halls={halls}
        initialDate={defaultDate}
        onSelectSlot={hall.isActive ? handleSelectSlot : undefined}
      />

      <BookingRequestModal
        hall={hall}
        isOpen={isModalOpen}
        onClose={() => {
          setModalOpen(false);
          setDismissedAutoOpen(true);
        }}
        initialDate={selectedDate}
        initialStartTime={selectedStart}
        initialEndTime={selectedEnd}
      />
    </div>
  );
}
