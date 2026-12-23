'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Calendar, Building, ArrowRight, CheckCircle2, AlertCircle, UserCheck, LogIn, BellPlus, Plus, Trash2, Layers, ShieldAlert, Repeat } from 'lucide-react';
import { Hall, RecurrenceFrequency, UploadedBookingDocument } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Alert } from '@/components/ui/alert';
import { DocumentUploadField } from './document-upload-field';
import { SetupPlanningSection } from './setup-planning-section';
import { formatTimeInAppTz, getAppTodayDateString, getTimezoneLabel } from '@/lib/utils/timezone';
import { useSupabaseUser } from '@/lib/supabase/use-user';
import { useLanguage, AppLanguage } from '@/lib/i18n/language-context';
import { calculateBookingFeeSummary } from '@/lib/config/compliance-config';
import { clearBookingDraft, loadBookingDraft, saveBookingDraft } from '@/lib/utils/booking-draft';
import {
  calculateSetupAndEquipmentCharges,
  EquipmentId,
  getAvailableEquipmentForHall,
  getAvailableRoomLayoutsForHall,
  RoomLayoutId,
} from '@/lib/config/equipment-catalog';

interface StandaloneBookingFormProps {
  halls: Hall[];
  initialHallId?: string;
  initialDate?: string;
  initialStartTime?: string;
  initialEndTime?: string;
}

export function StandaloneBookingForm({
  halls,
  initialHallId,
  initialDate,
  initialStartTime,
  initialEndTime,
}: StandaloneBookingFormProps) {
  const router = useRouter();
  const defaultHall = halls.find((h) => h.id === initialHallId) || halls[0];
  const tzLabel = getTimezoneLabel();
  const { lang, setLang } = useLanguage();

  const [initialDraft] = React.useState(() => loadBookingDraft(initialHallId));
  const resolvedDefaultHall =
    halls.find((h) => h.id === (initialHallId || initialDraft?.hallId)) || defaultHall;

  const [formData, setFormData] = React.useState({
    hallId: resolvedDefaultHall?.id || '',
    requesterName: null as string | null,
    requesterEmail: null as string | null,
    requesterPhone: null as string | null,
    requesterOrg: null as string | null,
    eventName: initialDraft?.eventName || '',
    eventType: initialDraft?.eventType || 'Community Meeting',
    expectedAttendees:
      typeof initialDraft?.expectedAttendees === 'number' && resolvedDefaultHall
        ? Math.min(initialDraft.expectedAttendees, resolvedDefaultHall.capacity)
        : resolvedDefaultHall
          ? Math.min(50, resolvedDefaultHall.capacity)
          : 25,
    bookingDate: initialDate || initialDraft?.bookingDate || getAppTodayDateString(),
    startTime: initialStartTime || initialDraft?.startTime || resolvedDefaultHall?.operatingHours?.open || '10:00',
    endTime: initialEndTime || initialDraft?.endTime || '14:00',
    specialRequests: initialDraft?.specialRequests || '',
    accessibilityRequest: '',
    agreeToTerms: false,
    marketingOptIn: false,
  });

  const [formErrors, setFormErrors] = React.useState<Record<string, string>>({});
  const [documents, setDocuments] = React.useState<UploadedBookingDocument[]>([]);
  const [duplicateBookings, setDuplicateBookings] = React.useState<
    Array<{
      id: string;
      referenceNumber: string;
      hallName: string;
      eventName: string;
      status: string;
      startTime: string;
      endTime: string;
    }>
  >([]);
  const [allowDuplicateBooking, setAllowDuplicateBooking] = React.useState(false);
  const [roomLayout, setRoomLayout] = React.useState<RoomLayoutId>(
    initialDraft?.roomLayout || 'THEATER'
  );
  const [setupMinutes, setSetupMinutes] = React.useState<number>(
    typeof initialDraft?.setupMinutes === 'number' ? initialDraft.setupMinutes : 30
  );
  const [cleanupMinutes, setCleanupMinutes] = React.useState<number>(
    typeof initialDraft?.cleanupMinutes === 'number' ? initialDraft.cleanupMinutes : 30
  );
  const [reminderLeadHours, setReminderLeadHours] = React.useState<string>('default');
  const [equipmentQuantities, setEquipmentQuantities] = React.useState<Record<EquipmentId, number>>(
    initialDraft?.equipmentQuantities || {
      tables: 0,
      chairs: 0,
      microphones: 0,
      projector: 0,
      podium: 0,
    }
  );
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSlotConflict, setIsSlotConflict] = React.useState(false);
  const [joiningWaitlist, setJoiningWaitlist] = React.useState(false);
  const [waitlistFeedback, setWaitlistFeedback] = React.useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const addDaysToDate = (dateStr: string, days: number) => {
    const d = new Date(`${dateStr}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };

  const [bookingMode, setBookingMode] = React.useState<'SINGLE' | 'MULTI' | 'RECURRING'>('SINGLE');
  const [recurrenceFrequency, setRecurrenceFrequency] = React.useState<RecurrenceFrequency>('WEEKLY');
  const [recurrenceOccurrences, setRecurrenceOccurrences] = React.useState<number>(4);
  const [excludedDates, setExcludedDates] = React.useState<string[]>([]);
  const [recurringPreview, setRecurringPreview] = React.useState<{
    dates: Array<{
      occurrenceIndex: number;
      bookingDate: string;
      startTime: string;
      endTime: string;
      isAvailable: boolean;
      conflictMessage?: string;
      baseRentalFee: number;
      securityDeposit: number;
      estimatedTotal: number;
    }>;
    totalBaseRentalFee: number;
    totalSecurityDeposit: number;
    combinedEstimatedTotal: number;
  } | null>(null);
  const [recurringPreviewLoading, setRecurringPreviewLoading] = React.useState(false);
  const [recurringPreviewError, setRecurringPreviewError] = React.useState<string | null>(null);
  const [multiSlots, setMultiSlots] = React.useState<
    Array<{ id: string; hallId: string; bookingDate: string; startTime: string; endTime: string }>
  >(() => [
    {
      id: 'slot-1',
      hallId: defaultHall?.id || '',
      bookingDate: initialDate || getAppTodayDateString(),
      startTime: initialStartTime || defaultHall?.operatingHours?.open || '10:00',
      endTime: initialEndTime || '14:00',
    },
    {
      id: 'slot-2',
      hallId: defaultHall?.id || '',
      bookingDate: addDaysToDate(initialDate || getAppTodayDateString(), 1),
      startTime: initialStartTime || defaultHall?.operatingHours?.open || '10:00',
      endTime: initialEndTime || '14:00',
    },
  ]);

  const multiFeeItems = React.useMemo(() => {
    return multiSlots.map((slot) => {
      const h = halls.find((item) => item.id === slot.hallId) || defaultHall;
      const summary = h
        ? calculateBookingFeeSummary(h.hourlyRate, slot.startTime, slot.endTime)
        : null;
      return { slot, hall: h, summary };
    });
  }, [multiSlots, halls, defaultHall]);

  const combinedMultiTotals = React.useMemo(() => {
    return multiFeeItems.reduce(
      (acc, item) => {
        if (!item.summary) return acc;
        acc.base += item.summary.baseRentalFee;
        acc.deposit += item.summary.securityDeposit;
        acc.total += item.summary.estimatedTotalDueOnApproval;
        return acc;
      },
      { base: 0, deposit: 0, total: 0 }
    );
  }, [multiFeeItems]);

  const { user, isLoading: isAuthLoading, isConfigured: isSupabaseReady } = useSupabaseUser();

  const requesterName = formData.requesterName ?? user?.profile.fullName ?? '';
  const requesterEmail = formData.requesterEmail ?? user?.email ?? '';
  const requesterPhone = formData.requesterPhone ?? user?.profile.phone ?? '';
  const requesterOrg = formData.requesterOrg ?? user?.profile.organization ?? '';

  const selectedHall = halls.find((h) => h.id === formData.hallId) || defaultHall;
  const combinedMultiCapacity = React.useMemo(() => {
    const uniqueHallCaps = new Map<string, number>();
    for (const s of multiSlots) {
      const h = halls.find((item) => item.id === s.hallId);
      if (h) uniqueHallCaps.set(h.id, h.capacity);
    }
    return Array.from(uniqueHallCaps.values()).reduce((sum, cap) => sum + cap, 0);
  }, [multiSlots, halls]);

  const effectiveCapacityLimit = React.useMemo(() => {
    if (bookingMode === 'MULTI') {
      return combinedMultiCapacity > 0
        ? combinedMultiCapacity
        : selectedHall?.capacity || 2000;
    }
    return selectedHall?.capacity || 2000;
  }, [bookingMode, combinedMultiCapacity, selectedHall]);
  const isOverCapacity = Number(formData.expectedAttendees) > effectiveCapacityLimit;
  const availableLayouts = React.useMemo(
    () => (selectedHall ? getAvailableRoomLayoutsForHall(selectedHall) : []),
    [selectedHall]
  );
  const availableEquipment = React.useMemo(
    () => (selectedHall ? getAvailableEquipmentForHall(selectedHall) : []),
    [selectedHall]
  );

  React.useEffect(() => {
    if (!selectedHall) return;
    const layoutValid = availableLayouts.some((l) => l.id === roomLayout && l.available);
    if (!layoutValid) {
      setRoomLayout('THEATER');
    }
    setEquipmentQuantities((prev) => {
      const next = { ...prev };
      for (const eq of availableEquipment) {
        if (!eq.available) {
          next[eq.id] = 0;
        } else if (next[eq.id] > eq.maxQuantity) {
          next[eq.id] = eq.maxQuantity;
        }
      }
      return next;
    });
  }, [selectedHall?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const equipmentRequestsList = React.useMemo(
    () =>
      (Object.entries(equipmentQuantities) as Array<[EquipmentId, number]>)
        .filter(([, qty]) => qty > 0)
        .map(([id, quantity]) => ({ id, quantity })),
    [equipmentQuantities]
  );

  const setupCharges = React.useMemo(
    () =>
      selectedHall
        ? calculateSetupAndEquipmentCharges({
            hall: selectedHall,
            roomLayout,
            equipmentRequests: equipmentRequestsList,
          })
        : { layoutFee: 0, equipmentFee: 0, totalExtraCharges: 0, lineItems: [], invalidItems: [] },
    [selectedHall, roomLayout, equipmentRequestsList]
  );

  const feeSummary = selectedHall
    ? calculateBookingFeeSummary(
        selectedHall.hourlyRate,
        formData.startTime,
        formData.endTime,
        setupCharges.totalExtraCharges
      )
    : null;

  React.useEffect(() => {
    if (bookingMode !== 'SINGLE' || !formData.hallId || !formData.bookingDate) {
      setDuplicateBookings([]);
      setAllowDuplicateBooking(false);
      return;
    }
    const emailTrimmed = requesterEmail.trim();
    if (!emailTrimmed && !user) {
      setDuplicateBookings([]);
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      try {
        const qs = new URLSearchParams({
          hallId: formData.hallId,
          date: formData.bookingDate,
        });
        if (emailTrimmed) qs.set('email', emailTrimmed);
        const res = await fetch(`/api/bookings/check-duplicate?${qs.toString()}`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = await res.json();
        if (active) {
          setDuplicateBookings(data.duplicates || []);
          setAllowDuplicateBooking(false);
        }
      } catch {
        // Ignore network errors on background check
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [bookingMode, formData.hallId, formData.bookingDate, requesterEmail, user]);

  // Reset excluded dates when switching to recurring mode or changing params

  // Live availability preview for recurring schedule
  React.useEffect(() => {
    if (
      bookingMode !== 'RECURRING' ||
      !formData.hallId ||
      !formData.bookingDate ||
      !formData.startTime ||
      !formData.endTime ||
      formData.endTime <= formData.startTime
    ) {
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      setRecurringPreviewLoading(true);
      try {
        const res = await fetch('/api/recurring-bookings/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            hallId: formData.hallId,
            frequency: recurrenceFrequency,
            startDate: formData.bookingDate,
            startTime: formData.startTime,
            endTime: formData.endTime,
            occurrences: recurrenceOccurrences,
            excludedDates: [],
          }),
        });
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setRecurringPreview(null);
          setRecurringPreviewError(data.error || 'Unable to preview recurring dates.');
        } else {
          setRecurringPreview(data.preview);
          setRecurringPreviewError(null);
        }
      } catch {
        if (active) {
          setRecurringPreviewError('Network error while checking recurring date availability.');
        }
      } finally {
        if (active) setRecurringPreviewLoading(false);
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    bookingMode,
    formData.hallId,
    formData.bookingDate,
    formData.startTime,
    formData.endTime,
    recurrenceFrequency,
    recurrenceOccurrences,
  ]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    if (formErrors[name]) {
      setFormErrors((prev) => {
        const copy = { ...prev };
        delete copy[name];
        return copy;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !selectedHall) return;
    setSubmitError(null);
    setIsSlotConflict(false);
    setWaitlistFeedback(null);
    setFormErrors({});

    const errors: Record<string, string> = {};
    if (!requesterName.trim()) errors.requesterName = 'Full name is required';
    if (!requesterEmail.trim()) errors.requesterEmail = 'Email is required';
    if (!requesterPhone.trim()) errors.requesterPhone = 'Phone number is required';
    if (!formData.eventName.trim()) errors.eventName = 'Event title is required';
    if (Number(formData.expectedAttendees) <= 0) {
      errors.expectedAttendees = 'Must be at least 1 guest';
    } else if (Number(formData.expectedAttendees) > effectiveCapacityLimit) {
      errors.expectedAttendees = `Exceeds maximum occupancy limit of ${effectiveCapacityLimit} guests`;
    }
    if (bookingMode === 'SINGLE' || bookingMode === 'RECURRING') {
      if (!formData.bookingDate) {
        errors.bookingDate = 'Event date is required';
      } else if (formData.bookingDate < getAppTodayDateString()) {
        errors.bookingDate = 'Booking date cannot be in the past';
      }
      if (!formData.endTime || formData.endTime <= formData.startTime) {
        errors.endTime = 'End time must be after start time';
      }
    }
    if (bookingMode === 'RECURRING' && recurringPreview) {
      const includedDates = recurringPreview.dates.filter(
        (d) => !excludedDates.includes(d.bookingDate)
      );
      if (includedDates.length < 2) {
        errors.bookingDate = 'Please keep at least 2 dates in your recurring schedule.';
      } else if (includedDates.some((d) => !d.isAvailable)) {
        errors.bookingDate =
          'One or more selected dates have a conflict. Please uncheck conflicting dates or choose another time.';
      }
    }
    if (!formData.agreeToTerms) {
      errors.agreeToTerms = 'You must agree to the facility usage terms';
    }

    if (isSupabaseReady && !isAuthLoading && !user) {
      saveBookingDraft({
        hallId: formData.hallId,
        hallSlug: selectedHall?.slug,
        bookingDate: formData.bookingDate,
        startTime: formData.startTime,
        endTime: formData.endTime,
        eventName: formData.eventName,
        eventType: formData.eventType,
        expectedAttendees: Number(formData.expectedAttendees),
        specialRequests: formData.specialRequests,
        roomLayout,
        setupMinutes,
        cleanupMinutes,
        equipmentQuantities,
      });
      const returnUrl = `/request?hallId=${encodeURIComponent(formData.hallId)}`;
      router.push(`/login?next=${encodeURIComponent(returnUrl)}`);
      return;
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setIsSubmitting(true);
    try {
      if (bookingMode === 'RECURRING') {
        const res = await fetch('/api/recurring-bookings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            hallId: formData.hallId,
            requesterName,
            requesterEmail,
            requesterPhone,
            requesterOrg,
            eventName: formData.eventName,
            eventType: formData.eventType,
            expectedAttendees: Number(formData.expectedAttendees),
            frequency: recurrenceFrequency,
            startDate: formData.bookingDate,
            startTime: formData.startTime,
            endTime: formData.endTime,
            occurrences: recurrenceOccurrences,
            excludedDates,
            specialRequests: formData.specialRequests,
            agreeToTerms: formData.agreeToTerms,
            marketingOptIn: formData.marketingOptIn,
            documents,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setSubmitError(data.error || 'Unable to submit recurring booking schedule.');
          return;
        }
        router.push(`/track?ref=${encodeURIComponent(data.series.seriesReference)}`);
        return;
      }

      if (bookingMode === 'MULTI') {
        const res = await fetch('/api/multi-bookings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            requesterName,
            requesterEmail,
            requesterPhone,
            requesterOrg,
            eventName: formData.eventName,
            eventType: formData.eventType,
            expectedAttendees: Number(formData.expectedAttendees),
            specialRequests: formData.specialRequests,
            agreeToTerms: formData.agreeToTerms,
            marketingOptIn: formData.marketingOptIn,
            slots: multiSlots.map(({ hallId, bookingDate, startTime, endTime }) => ({
              hallId,
              bookingDate,
              startTime,
              endTime,
            })),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setSubmitError(data.error || 'Unable to submit multi-hall booking request.');
          return;
        }
        router.push(`/track?ref=${encodeURIComponent(data.group.groupReference)}`);
        return;
      }

      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          requesterName,
          requesterEmail,
          requesterPhone,
          requesterOrg,
          expectedAttendees: Number(formData.expectedAttendees),
          estimatedTotal: feeSummary?.estimatedTotalDueOnApproval,
          accessibilityRequest: formData.accessibilityRequest,
          roomLayout,
          setupMinutes,
          cleanupMinutes,
          equipmentRequests: equipmentRequestsList,
          preferredLanguage: lang,
          reminderEnabled: reminderLeadHours !== 'none',
          reminderLeadHours:
            reminderLeadHours === 'default' || reminderLeadHours === 'none'
              ? null
              : Number(reminderLeadHours),
          allowDuplicateBooking,
          documents,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 422 && data.issues) {
          const apiErrors: Record<string, string> = {};
          data.issues.forEach((issue: { path: string[]; message: string }) => {
            if (issue.path[0]) apiErrors[issue.path[0]] = issue.message;
          });
          setFormErrors(apiErrors);
        }
        if (Array.isArray(data.duplicateBookings) && data.duplicateBookings.length > 0) {
          setDuplicateBookings(data.duplicateBookings);
        }
        setIsSlotConflict(res.status === 409 && !data.duplicateBookings);
        setSubmitError(data.details || data.error || 'Unable to submit booking request.');
        return;
      }

      clearBookingDraft();
      router.push(`/request/confirmation?ref=${encodeURIComponent(data.referenceNumber)}`);
    } catch {
      setSubmitError('Network error while submitting request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (halls.length === 0) {
    return (
      <div className="civic-card p-10 bg-white border border-[#E5DFD5] text-center space-y-3">
        <Building className="w-10 h-10 text-[#8A8275] mx-auto" />
        <h2 className="text-base font-bold text-[#1C1917]">No Active Halls Available</h2>
        <p className="text-xs text-[#615B52]">
          No active community halls are available for booking requests right now.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="civic-card p-6 sm:p-8 bg-white border border-[#E5DFD5] space-y-6">
      <Alert variant="info" className="text-xs">
        <strong>Request Review Process:</strong> Submitting this form registers a{' '}
        <strong>PENDING</strong> booking request. Slots are not locked until reviewed and approved by facility staff.
      </Alert>

      {isSupabaseReady && !isAuthLoading && (
        user ? (
          <div className="p-3.5 rounded-md bg-[#EBF3EE] border border-[#CDE3D5] text-xs text-[#1A3B2B] flex items-center gap-2.5">
            <UserCheck className="w-4 h-4 shrink-0 text-[#1A3B2B]" />
            <span>
              Signed in as <strong>{user.email}</strong>. Your profile details are pre-filled and this request will be linked to your{' '}
              <Link href="/my-requests" className="underline font-semibold">
                My Requests
              </Link>{' '}
              dashboard.
            </span>
          </div>
        ) : (
          <div className="p-3.5 rounded-md bg-[#FBF9F5] border border-[#E5DFD5] text-xs text-[#615B52] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <LogIn className="w-4 h-4 shrink-0 text-[#1A3B2B]" />
              <span>
                <strong>Sign in required:</strong> Please sign in or create a citizen account before submitting a hall booking request. Any details you enter here will be preserved.
              </span>
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href={`/login?next=${encodeURIComponent(`/request?hallId=${formData.hallId}`)}`}
                onClick={() =>
                  saveBookingDraft({
                    hallId: formData.hallId,
                    hallSlug: selectedHall?.slug,
                    bookingDate: formData.bookingDate,
                    startTime: formData.startTime,
                    endTime: formData.endTime,
                    eventName: formData.eventName,
                    eventType: formData.eventType,
                    expectedAttendees: Number(formData.expectedAttendees),
                    specialRequests: formData.specialRequests,
                    roomLayout,
                    setupMinutes,
                    cleanupMinutes,
                    equipmentQuantities,
                  })
                }
              >
                <Button type="button" variant="outline" size="sm" className="text-xs">
                  Sign In
                </Button>
              </Link>
              <Link
                href={`/signup?next=${encodeURIComponent(`/request?hallId=${formData.hallId}`)}`}
                onClick={() =>
                  saveBookingDraft({
                    hallId: formData.hallId,
                    hallSlug: selectedHall?.slug,
                    bookingDate: formData.bookingDate,
                    startTime: formData.startTime,
                    endTime: formData.endTime,
                    eventName: formData.eventName,
                    eventType: formData.eventType,
                    expectedAttendees: Number(formData.expectedAttendees),
                    specialRequests: formData.specialRequests,
                    roomLayout,
                    setupMinutes,
                    cleanupMinutes,
                    equipmentQuantities,
                  })
                }
              >
                <Button type="button" variant="secondary" size="sm" className="text-xs">
                  Create Account
                </Button>
              </Link>
            </div>
          </div>
        )
      )}

      {submitError && (
        <Alert variant="error" title="Unable to Submit Request" className="text-xs">
          <div className="space-y-2.5">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
            {isSlotConflict && (
              <div className="pt-1 flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={joiningWaitlist}
                  onClick={async () => {
                    setWaitlistFeedback(null);
                    if (!requesterName.trim() || !requesterEmail.trim()) {
                      setWaitlistFeedback({
                        type: 'error',
                        text: 'Please fill in your full name and email address below before joining the waitlist.',
                      });
                      return;
                    }
                    setJoiningWaitlist(true);
                    try {
                      const res = await fetch('/api/waitlist', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          hallId: formData.hallId,
                          bookingDate: formData.bookingDate,
                          startTime: formData.startTime,
                          endTime: formData.endTime,
                          requesterName: requesterName.trim(),
                          requesterEmail: requesterEmail.trim(),
                          requesterPhone: requesterPhone.trim(),
                        }),
                      });
                      const data = await res.json();
                      setWaitlistFeedback(
                        res.ok
                          ? { type: 'success', text: data.message || 'Added to waitlist.' }
                          : { type: 'error', text: data.error || 'Could not join waitlist.' }
                      );
                    } catch {
                      setWaitlistFeedback({ type: 'error', text: 'Network error joining waitlist.' });
                    } finally {
                      setJoiningWaitlist(false);
                    }
                  }}
                  className="bg-white text-[#7A2E14] border-[#F1CEBF] hover:bg-[#FAEEE8] text-xs gap-1.5"
                >
                  <BellPlus className="w-3.5 h-3.5" />
                  {joiningWaitlist ? 'Joining Waitlist...' : 'Join Waitlist for This Slot'}
                </Button>
              </div>
            )}
            {waitlistFeedback && (
              <p
                className={`text-[11px] font-semibold ${
                  waitlistFeedback.type === 'success' ? 'text-[#1A3B2B]' : 'text-[#B42318]'
                }`}
              >
                {waitlistFeedback.text}
              </p>
            )}
          </div>
        </Alert>
      )}

      {/* Step 1: Hall & Schedule */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5DFD5] pb-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#1C1917] flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#1A3B2B]" />
            1. Select Venue &amp; Schedule ({tzLabel})
          </h2>
          <div className="inline-flex flex-wrap rounded-md border border-[#D8CBB8] bg-[#FBF9F5] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setBookingMode('SINGLE')}
              className={`px-2.5 py-1 rounded font-semibold transition-colors ${
                bookingMode === 'SINGLE'
                  ? 'bg-[#1A3B2B] text-white'
                  : 'text-[#615B52] hover:text-[#1C1917]'
              }`}
            >
              Single Hall &amp; Date
            </button>
            <button
              type="button"
              onClick={() => {
                setBookingMode('RECURRING');
                setExcludedDates([]);
              }}
              className={`px-2.5 py-1 rounded font-semibold inline-flex items-center gap-1 transition-colors ${
                bookingMode === 'RECURRING'
                  ? 'bg-[#1A3B2B] text-white'
                  : 'text-[#615B52] hover:text-[#1C1917]'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              Recurring Schedule
            </button>
            <button
              type="button"
              onClick={() => setBookingMode('MULTI')}
              className={`px-2.5 py-1 rounded font-semibold inline-flex items-center gap-1 transition-colors ${
                bookingMode === 'MULTI'
                  ? 'bg-[#1A3B2B] text-white'
                  : 'text-[#615B52] hover:text-[#1C1917]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Multiple Halls / Dates
            </button>
          </div>
        </div>

        {bookingMode === 'RECURRING' ? (
          <div className="space-y-4">
            <p className="text-xs text-[#615B52]">
              Ideal for community groups, weekly meetings, workshops, or monthly club sessions. All requested dates are grouped under one recurring series reference (`REC-...`) for staff review.
            </p>

            <Select
              label="Community Hall"
              name="hallId"
              required
              value={formData.hallId}
              onChange={handleChange}
              options={halls.map((h) => ({
                value: h.id,
                label: `${h.name} — ${h.neighborhood} (Cap. ${h.capacity}, ₹${h.hourlyRate}/hr)`,
              }))}
            />

            {selectedHall && (
              <div className="p-3 rounded-md bg-[#FBF9F5] border border-[#E5DFD5] text-xs text-[#615B52] flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong>Hours:</strong> {selectedHall.operatingHours.open} – {selectedHall.operatingHours.close} •{' '}
                  <strong>Max Capacity:</strong> {selectedHall.capacity} guests
                </span>
                <Link href={`/halls/${selectedHall.slug}`} className="text-[#1A3B2B] font-semibold hover:underline">
                  Inspect full availability calendar →
                </Link>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="lg:col-span-2">
                <Select
                  label="Repeat Frequency"
                  name="recurrenceFrequency"
                  value={recurrenceFrequency}
                  onChange={(e) => setRecurrenceFrequency(e.target.value as RecurrenceFrequency)}
                  options={[
                    { value: 'WEEKLY', label: 'Weekly (Every 7 days)' },
                    { value: 'BIWEEKLY', label: 'Biweekly (Every 14 days)' },
                    { value: 'MONTHLY', label: 'Monthly (Same day each month)' },
                  ]}
                />
              </div>
              <Input
                label="First Session Date"
                name="bookingDate"
                type="date"
                min={getAppTodayDateString()}
                required
                value={formData.bookingDate}
                onChange={handleChange}
                error={formErrors.bookingDate}
              />
              <Input
                label="Sessions (2–24)"
                name="recurrenceOccurrences"
                type="number"
                min={2}
                max={24}
                required
                value={recurrenceOccurrences}
                onChange={(e) => {
                  const val = Math.max(2, Math.min(24, Number(e.target.value) || 2));
                  setRecurrenceOccurrences(val);
                }}
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  label="Start"
                  name="startTime"
                  type="time"
                  required
                  value={formData.startTime}
                  onChange={handleChange}
                  error={formErrors.startTime}
                />
                <Input
                  label="End"
                  name="endTime"
                  type="time"
                  required
                  value={formData.endTime}
                  onChange={handleChange}
                  error={formErrors.endTime}
                />
              </div>
            </div>

            {recurringPreviewError && (
              <Alert variant="error" title="Schedule Preview Error" className="text-xs">
                {recurringPreviewError}
              </Alert>
            )}

            {recurringPreview && (
              <div className="p-3.5 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1C1917]">
                    Generated Dates Preview (
                    {recurringPreview.dates.filter((d) => !excludedDates.includes(d.bookingDate)).length} of{' '}
                    {recurringPreview.dates.length} selected)
                  </span>
                  {recurringPreviewLoading && (
                    <span className="text-[11px] text-[#615B52]">Checking availability...</span>
                  )}
                </div>
                <div className="max-h-60 overflow-y-auto divide-y divide-[#E5DFD5] bg-white rounded border border-[#E5DFD5]">
                  {recurringPreview.dates.map((item) => {
                    const isExcluded = excludedDates.includes(item.bookingDate);
                    const weekday = new Date(`${item.bookingDate}T00:00:00Z`).toLocaleDateString('en-US', {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      timeZone: 'UTC',
                    });
                    return (
                      <label
                        key={item.bookingDate}
                        className={`flex items-center justify-between gap-3 px-3 py-2 text-xs cursor-pointer hover:bg-[#FBF9F5] ${
                          isExcluded ? 'opacity-50' : ''
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={!isExcluded}
                            onChange={() => {
                              setExcludedDates((prev) =>
                                prev.includes(item.bookingDate)
                                  ? prev.filter((d) => d !== item.bookingDate)
                                  : [...prev, item.bookingDate]
                              );
                            }}
                            className="h-3.5 w-3.5 rounded border-[#D8CBB8] text-[#1A3B2B] focus:ring-[#1A3B2B]"
                          />
                          <span className="font-semibold text-[#1C1917]">#{item.occurrenceIndex}</span>
                          <span className="text-[#47433E]">{weekday}</span>
                          <span className="text-[#615B52] font-mono text-[11px]">
                            {item.startTime}–{item.endTime}
                          </span>
                        </span>
                        <span className="shrink-0">
                          {item.isAvailable ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#EBF3EE] text-[#1A3B2B]">
                              <CheckCircle2 className="w-3 h-3" />
                              Available
                            </span>
                          ) : (
                            <span
                              title={item.conflictMessage || 'Conflict detected'}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FEF3F2] text-[#B42318]"
                            >
                              <AlertCircle className="w-3 h-3" />
                              Conflict (uncheck to skip)
                            </span>
                          )}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : bookingMode === 'SINGLE' ? (
          <>
            <Select
              label="Community Hall"
              name="hallId"
              required
              value={formData.hallId}
              onChange={handleChange}
              options={halls.map((h) => ({
                value: h.id,
                label: `${h.name} — ${h.neighborhood} (Cap. ${h.capacity}, ₹${h.hourlyRate}/hr)`,
              }))}
            />

            {selectedHall && (
              <div className="p-3 rounded-md bg-[#FBF9F5] border border-[#E5DFD5] text-xs text-[#615B52] flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong>Hours:</strong> {selectedHall.operatingHours.open} – {selectedHall.operatingHours.close} •{' '}
                  <strong>Max Capacity:</strong> {selectedHall.capacity} guests
                </span>
                <Link href={`/halls/${selectedHall.slug}`} className="text-[#1A3B2B] font-semibold hover:underline">
                  Inspect full availability calendar →
                </Link>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="Event Date"
                name="bookingDate"
                type="date"
                min={getAppTodayDateString()}
                required
                value={formData.bookingDate}
                onChange={handleChange}
                error={formErrors.bookingDate}
              />
              <Input
                label="Start Time"
                name="startTime"
                type="time"
                required
                value={formData.startTime}
                onChange={handleChange}
                error={formErrors.startTime}
              />
              <Input
                label="End Time"
                name="endTime"
                type="time"
                required
                value={formData.endTime}
                onChange={handleChange}
                error={formErrors.endTime}
              />
            </div>
          </>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-[#615B52]">
              Request multiple halls for the same event or consecutive dates under one combined application reference (`MBK-...`).
            </p>
            {multiSlots.map((slot, idx) => (
              <div
                key={slot.id}
                className="p-3.5 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#1A3B2B]">Slot #{idx + 1}</span>
                  {multiSlots.length > 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        setMultiSlots((prev) => prev.filter((item) => item.id !== slot.id))
                      }
                      className="text-xs text-[#B42318] hover:underline inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
                      Hall
                    </label>
                    <select
                      value={slot.hallId}
                      onChange={(e) =>
                        setMultiSlots((prev) =>
                          prev.map((item) =>
                            item.id === slot.id ? { ...item, hallId: e.target.value } : item
                          )
                        )
                      }
                      className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs"
                    >
                      {halls.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} (₹{h.hourlyRate}/hr)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
                      Date
                    </label>
                    <input
                      type="date"
                      min={getAppTodayDateString()}
                      value={slot.bookingDate}
                      onChange={(e) =>
                        setMultiSlots((prev) =>
                          prev.map((item) =>
                            item.id === slot.id ? { ...item, bookingDate: e.target.value } : item
                          )
                        )
                      }
                      className="w-full h-9 px-2 rounded border border-[#D8CBB8] bg-white text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
                      Start
                    </label>
                    <input
                      type="time"
                      value={slot.startTime}
                      onChange={(e) =>
                        setMultiSlots((prev) =>
                          prev.map((item) =>
                            item.id === slot.id ? { ...item, startTime: e.target.value } : item
                          )
                        )
                      }
                      className="w-full h-9 px-2 rounded border border-[#D8CBB8] bg-white text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
                      End
                    </label>
                    <input
                      type="time"
                      value={slot.endTime}
                      onChange={(e) =>
                        setMultiSlots((prev) =>
                          prev.map((item) =>
                            item.id === slot.id ? { ...item, endTime: e.target.value } : item
                          )
                        )
                      }
                      className="w-full h-9 px-2 rounded border border-[#D8CBB8] bg-white text-xs"
                    />
                  </div>
                </div>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const last = multiSlots[multiSlots.length - 1];
                  setMultiSlots((prev) => [
                    ...prev,
                    {
                      id: `slot-${Date.now()}`,
                      hallId: last?.hallId || defaultHall?.id || '',
                      bookingDate: addDaysToDate(last?.bookingDate || getAppTodayDateString(), 1),
                      startTime: last?.startTime || '10:00',
                      endTime: last?.endTime || '14:00',
                    },
                  ]);
                }}
                className="text-xs gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Next Consecutive Day
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const last = multiSlots[multiSlots.length - 1];
                  const altHall = halls.find((h) => h.id !== last?.hallId) || defaultHall;
                  setMultiSlots((prev) => [
                    ...prev,
                    {
                      id: `slot-${Date.now()}`,
                      hallId: altHall?.id || '',
                      bookingDate: last?.bookingDate || getAppTodayDateString(),
                      startTime: last?.startTime || '10:00',
                      endTime: last?.endTime || '14:00',
                    },
                  ]);
                }}
                className="text-xs gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Another Hall
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Step 2: Event Info */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#1C1917] border-b border-[#E5DFD5] pb-2">
          2. Event Details
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <Input
              label="Event Name"
              name="eventName"
              placeholder="e.g. Neighborhood Cultural Gathering"
              required
              value={formData.eventName}
              onChange={handleChange}
              error={formErrors.eventName}
            />
          </div>
          <Select
            label="Event Category"
            name="eventType"
            required
            value={formData.eventType}
            onChange={handleChange}
            options={[
              { value: 'Community Meeting', label: 'Community Meeting' },
              { value: 'Cultural & Heritage Celebration', label: 'Cultural & Heritage Celebration' },
              { value: 'Civic / Non-profit Workshop', label: 'Civic / Non-profit Workshop' },
              { value: 'Private Gathering / Banquet', label: 'Private Gathering / Banquet' },
              { value: 'Performance / Rehearsal', label: 'Performance / Rehearsal' },
              { value: 'Educational Seminar', label: 'Educational Seminar' },
              { value: 'Other Civic Event', label: 'Other Civic Event' },
            ]}
          />
          <Input
            label={`Expected Attendance (Occupancy Limit: ${effectiveCapacityLimit})`}
            name="expectedAttendees"
            type="number"
            min={1}
            required
            value={formData.expectedAttendees}
            onChange={handleChange}
            error={
              isOverCapacity
                ? `Exceeds maximum occupancy limit of ${effectiveCapacityLimit} guests`
                : formErrors.expectedAttendees
            }
          />
        </div>

        {isOverCapacity && (
          <Alert variant="error" title="Occupancy Limit Exceeded" className="text-xs">
            Your expected attendance ({formData.expectedAttendees}) exceeds the maximum safe occupancy limit of{' '}
            <strong>{effectiveCapacityLimit} guests</strong>. Please reduce expected attendance or select a larger hall before submitting.
          </Alert>
        )}

        {selectedHall && (
          <div className="p-3.5 rounded-md bg-[#FBF9F5] border border-[#E5DFD5] text-xs space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-[#1C1917]">
              <ShieldAlert className="w-4 h-4 text-[#C85A32]" />
              <span>Capacity &amp; Safety Guidance — {selectedHall.name} (Max {selectedHall.capacity} Guests)</span>
            </div>
            <ul className="list-disc pl-5 space-y-1 text-[11px] text-[#47433E]">
              <li>Keep all emergency exits, fire extinguishers, and main aisles unobstructed at all times.</li>
              <li>Do not exceed the posted occupancy limit of {selectedHall.capacity} occupants at any point during the event.</li>
              {selectedHall.rulesAndPolicies.slice(0, 3).map((rule, idx) => (
                <li key={idx}>{rule}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Step 2B: Room Layout, Setup/Cleanup Time & Equipment Requests */}
      {selectedHall && bookingMode === 'SINGLE' && (
        <SetupPlanningSection
          hall={selectedHall}
          roomLayout={roomLayout}
          onRoomLayoutChange={setRoomLayout}
          setupMinutes={setupMinutes}
          onSetupMinutesChange={setSetupMinutes}
          cleanupMinutes={cleanupMinutes}
          onCleanupMinutesChange={setCleanupMinutes}
          equipmentQuantities={equipmentQuantities}
          onEquipmentQuantityChange={(id, qty) =>
            setEquipmentQuantities((prev) => ({ ...prev, [id]: qty }))
          }
          heading={`2b. Setup, Room Layout & Equipment (${selectedHall.name})`}
        />
      )}

      {/* Step 3: Contact Info */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#1C1917] border-b border-[#E5DFD5] pb-2">
          3. Requester Contact Information
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Full Name"
            name="requesterName"
            required
            value={requesterName}
            onChange={handleChange}
            error={formErrors.requesterName}
          />
          <Input
            label="Email Address"
            name="requesterEmail"
            type="email"
            required
            readOnly={Boolean(user?.email)}
            value={user?.email || requesterEmail}
            onChange={handleChange}
            error={formErrors.requesterEmail}
            helperText={user?.email ? 'Verified account email (used as contact & Reply-To).' : undefined}
          />
          <Input
            label="Phone Number"
            name="requesterPhone"
            type="tel"
            required
            value={requesterPhone}
            onChange={handleChange}
            error={formErrors.requesterPhone}
          />
          <Input
            label="Organization / Group (Optional)"
            name="requesterOrg"
            value={requesterOrg}
            onChange={handleChange}
          />
        </div>

        <Textarea
          label="Notes &amp; Setup Requirements (Optional)"
          name="specialRequests"
          value={formData.specialRequests}
          onChange={handleChange}
          placeholder="Microphone setup, stage chairs, seating arrangements..."
        />

        <div className="p-3.5 rounded-md border border-[#CDE3D5] bg-[#EBF3EE]/40 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="accessibility-request-input"
              className="text-xs font-semibold text-[#1C1917]"
            >
              Accessibility &amp; Accommodation Arrangements (Optional)
            </label>
            <span className="text-[11px] font-medium text-[#1A3B2B] bg-white px-2 py-0.5 rounded border border-[#CDE3D5]">
              Private — Visible Only to Authorized Staff
            </span>
          </div>
          <textarea
            id="accessibility-request-input"
            name="accessibilityRequest"
            rows={2}
            value={formData.accessibilityRequest}
            onChange={handleChange}
            placeholder="E.g. portable ramp placement, reserved accessible parking bay, ground-floor access, sign-language interpreter space..."
            className="w-full rounded-md border border-[#D8CBB8] bg-white px-3 py-2 text-xs text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1A3B2B]/20 focus:border-[#1A3B2B]"
          />
        </div>

        <DocumentUploadField
          documents={documents}
          onChange={setDocuments}
          eventType={formData.eventType}
        />

        <div className="p-3.5 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="preferred-language-select"
              className="block text-xs font-semibold text-[#1C1917]"
            >
              Preferred Language for Notices &amp; Emails
            </label>
            <p className="text-[11px] text-[#615B52] mb-1.5">
              Emails, status updates, and payment notices use this language.
            </p>
            <select
              id="preferred-language-select"
              value={lang}
              onChange={(e) => setLang(e.target.value as AppLanguage)}
              className="w-full h-9 px-3 rounded border border-[#D8CBB8] bg-white text-xs text-[#1C1917]"
            >
              <option value="en">English</option>
              <option value="kn">ಕನ್ನಡ (Kannada)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="reminder-preference-select"
              className="block text-xs font-semibold text-[#1C1917]"
            >
              Pre-Event Reminder Preference
            </label>
            <p className="text-[11px] text-[#615B52] mb-1.5">
              Choose when to receive your venue access &amp; setup reminder email.
            </p>
            <select
              id="reminder-preference-select"
              value={reminderLeadHours}
              onChange={(e) => setReminderLeadHours(e.target.value)}
              className="w-full h-9 px-3 rounded border border-[#D8CBB8] bg-white text-xs text-[#1C1917]"
            >
              <option value="default">Standard Reminder (24 hours before)</option>
              <option value="48">48 hours before event</option>
              <option value="12">12 hours before event</option>
              <option value="none">No pre-event reminder</option>
            </select>
          </div>
        </div>
      </div>

      {bookingMode === 'RECURRING' && recurringPreview ? (() => {
        const included = recurringPreview.dates.filter(
          (d) => !excludedDates.includes(d.bookingDate)
        );
        const totalBase = included.reduce((s, d) => s + d.baseRentalFee, 0);
        const totalDeposit = included.reduce((s, d) => s + d.securityDeposit, 0);
        const totalEst = included.reduce((s, d) => s + d.estimatedTotal, 0);
        return (
          <div className="p-4 rounded-md bg-[#FBF9F5] border border-[#E5DFD5] text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-[#1C1917]">
              <span>
                Combined Recurring Schedule Estimate ({included.length} Session{included.length === 1 ? '' : 's'})
              </span>
              <Link href="/legal/payment-terms" target="_blank" className="text-[#1A3B2B] underline font-semibold">
                View Payment &amp; Refund Terms →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[#615B52]">
              <div>
                Combined Base Rental:{' '}
                <strong className="text-[#1C1917]">₹{totalBase.toLocaleString('en-IN')}</strong>
              </div>
              <div>
                Combined Security Deposit:{' '}
                <strong className="text-[#1C1917]">₹{totalDeposit.toLocaleString('en-IN')}</strong>
              </div>
              <div>
                Combined Est. Total:{' '}
                <strong className="text-[#1A3B2B]">₹{totalEst.toLocaleString('en-IN')}</strong>
              </div>
            </div>
          </div>
        );
      })() : bookingMode === 'MULTI' ? (
        <div className="p-4 rounded-md bg-[#FBF9F5] border border-[#E5DFD5] text-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-[#1C1917]">
            <span>Combined Multi-Hall &amp; Multi-Date Estimate ({multiSlots.length} Slots)</span>
            <Link href="/legal/payment-terms" target="_blank" className="text-[#1A3B2B] underline font-semibold">
              View Payment &amp; Refund Terms →
            </Link>
          </div>
          <div className="divide-y divide-[#E5DFD5]">
            {multiFeeItems.map(({ slot, hall, summary }, idx) => (
              <div key={slot.id} className="py-1.5 flex items-center justify-between gap-2 text-[#47433E]">
                <span>
                  #{idx + 1}: <strong>{hall?.name || 'Hall'}</strong> &bull; {slot.bookingDate} ({slot.startTime}–{slot.endTime})
                </span>
                <span className="font-semibold text-[#1C1917]">
                  {summary ? `₹${summary.estimatedTotalDueOnApproval.toLocaleString('en-IN')}` : '—'}
                </span>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-[#E5DFD5] text-[#615B52]">
            <div>
              Combined Capacity:{' '}
              <strong className="text-[#1C1917]">{combinedMultiCapacity.toLocaleString('en-IN')} guests</strong>
            </div>
            <div>
              Combined Base Rental:{' '}
              <strong className="text-[#1C1917]">₹{combinedMultiTotals.base.toLocaleString('en-IN')}</strong>
            </div>
            <div>
              Combined Security Deposit:{' '}
              <strong className="text-[#1C1917]">₹{combinedMultiTotals.deposit.toLocaleString('en-IN')}</strong>
            </div>
            <div>
              Combined Est. Total:{' '}
              <strong className="text-[#1A3B2B]">₹{combinedMultiTotals.total.toLocaleString('en-IN')}</strong>
            </div>
          </div>
        </div>
      ) : feeSummary && (
        <div className="p-4 rounded-md bg-[#FBF9F5] border border-[#E5DFD5] text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-[#1C1917]">
            <span>Estimated Fee &amp; Deposit Summary (Payable Only After Approval)</span>
            <Link href="/legal/payment-terms" target="_blank" className="text-[#1A3B2B] underline font-semibold">
              View Payment &amp; Refund Terms →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-[#615B52]">
            <div>
              Base Rental ({feeSummary.durationHours}h × ₹{feeSummary.hourlyRate}/hr):{' '}
              <strong className="text-[#1C1917]">₹{feeSummary.baseRentalFee.toLocaleString('en-IN')}</strong>
            </div>
            <div>
              Setup &amp; Equipment:{' '}
              <strong className="text-[#1C1917]">
                ₹{(feeSummary.setupAndEquipmentFee || 0).toLocaleString('en-IN')}
              </strong>
            </div>
            <div>
              Refundable Security Deposit (25%, min ₹500):{' '}
              <strong className="text-[#1C1917]">₹{feeSummary.securityDeposit.toLocaleString('en-IN')}</strong>
            </div>
            <div>
              Est. Total on Approval:{' '}
              <strong className="text-[#1A3B2B]">₹{feeSummary.estimatedTotalDueOnApproval.toLocaleString('en-IN')}</strong>
            </div>
          </div>
          {setupCharges.lineItems.length > 0 && (
            <div className="pt-1 text-[11px] text-[#615B52]">
              Includes: {setupCharges.lineItems.map((li) => `${li.label} (₹${li.amount})`).join(', ')}
            </div>
          )}
        </div>
      )}

      <div className="space-y-3">
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            name="agreeToTerms"
            checked={formData.agreeToTerms}
            onChange={handleChange}
            className="mt-0.5 rounded border-[#CDC5B7] text-[#1A3B2B] focus:ring-[#1A3B2B] h-4 w-4"
          />
          <span className="text-xs text-[#615B52] leading-relaxed">
            I understand that submitting this request does not confirm a reservation until reviewed and approved by the facility administrator, and I agree to the{' '}
            <Link href="/legal/terms" target="_blank" className="text-[#1A3B2B] font-semibold underline">
              Terms &amp; Conditions
            </Link>
            ,{' '}
            <Link href="/legal/payment-terms" target="_blank" className="text-[#1A3B2B] font-semibold underline">
              Payment &amp; Subscription Terms
            </Link>
            , and{' '}
            <Link href="/legal/privacy-policy" target="_blank" className="text-[#1A3B2B] font-semibold underline">
              Privacy Policy
            </Link>
            .
          </span>
        </label>
        {formErrors.agreeToTerms && (
          <p className="mt-1 text-xs text-[#D92D20] font-medium">{formErrors.agreeToTerms}</p>
        )}

        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            name="marketingOptIn"
            checked={formData.marketingOptIn}
            onChange={handleChange}
            className="mt-0.5 rounded border-[#CDC5B7] text-[#1A3B2B] focus:ring-[#1A3B2B] h-4 w-4"
          />
          <span className="text-[11px] text-[#615B52] leading-relaxed">
            (Optional) Receive municipal hall availability announcements and community programming updates.{' '}
            <Link href="/legal/marketing-consent" target="_blank" className="text-[#1A3B2B] underline">
              Learn more
            </Link>
          </span>
        </label>
      </div>

      {bookingMode === 'SINGLE' && duplicateBookings.length > 0 && (
        <Alert
          variant="warning"
          title="Existing Request Found for This Hall & Date"
          className="text-xs"
        >
          <div className="space-y-2.5">
            <p>
              You already have {duplicateBookings.length} pending or approved request(s) for{' '}
              <strong>{selectedHall?.name}</strong> on <strong>{formData.bookingDate}</strong>.
              Please review your existing request before submitting another:
            </p>
            <ul className="space-y-1.5">
              {duplicateBookings.map((dup) => (
                <li
                  key={dup.id}
                  className="p-2 rounded bg-white border border-[#E5DFD5] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <span>
                    <strong className="font-mono text-[#1A3B2B]">{dup.referenceNumber}</strong> —{' '}
                    {dup.eventName} ({dup.status}, {formatTimeInAppTz(dup.startTime)}–
                    {formatTimeInAppTz(dup.endTime)})
                  </span>
                  <Link
                    href={`/track?ref=${encodeURIComponent(dup.referenceNumber)}`}
                    target="_blank"
                    className="font-semibold text-[#1A3B2B] underline shrink-0"
                  >
                    Review Request →
                  </Link>
                </li>
              ))}
            </ul>
            <label className="flex items-start gap-2 cursor-pointer pt-1 font-semibold text-[#1C1917]">
              <input
                type="checkbox"
                checked={allowDuplicateBooking}
                onChange={(e) => setAllowDuplicateBooking(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#1A3B2B]"
              />
              <span>
                I have reviewed my existing request and still want to submit another request for this hall and date.
              </span>
            </label>
          </div>
        </Alert>
      )}

      <div className="pt-4 border-t border-[#E5DFD5] flex flex-col sm:flex-row items-center justify-between gap-3">
        <Link href="/halls" className="text-xs text-[#615B52] hover:text-[#1A3B2B]">
          ← Browse All Halls
        </Link>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          isLoading={isSubmitting}
          disabled={
            isSubmitting ||
            isOverCapacity ||
            (bookingMode === 'SINGLE' && duplicateBookings.length > 0 && !allowDuplicateBooking)
          }
          className="w-full sm:w-auto gap-2 text-sm"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>Submit Pending Request</span>
          <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </form>
  );
}
