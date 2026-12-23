'use client';

import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Search, Building, Calendar, Users, Clock, History, Edit3, XCircle, Layers, FileText, Download, Eye, Repeat } from 'lucide-react';
import { BookingAmendmentPanel } from '@/components/halls/booking-amendment-panel';
import { DepositTrackingCard } from '@/components/halls/deposit-tracking-card';
import { ClosureRebookingBanner } from '@/components/halls/closure-rebooking-banner';
import { VenueAccessCard } from '@/components/halls/venue-access-card';
import { CalendarExportButtons } from '@/components/halls/calendar-export-buttons';
import { BookingPassCard } from '@/components/halls/booking-pass-card';
import { EventPlanningWorkspace } from '@/components/halls/event-planning-workspace';
import { AuditEvent, Booking, DocumentTemplate, MultiBookingGroup, RecurringBookingSeries } from '@/types';
import { formatRecurrenceLabel } from '@/lib/utils/recurrence';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import {
  formatDateInAppTz,
  formatTimeInAppTz,
  formatDateTimeInAppTz,
  getTimezoneLabel,
} from '@/lib/utils/timezone';
import { useLanguage } from '@/lib/i18n/language-context';
import { STATUS_NOTICES } from '@/lib/i18n/notices';

export function TrackRequestClient() {
  const searchParams = useSearchParams();
  const initialRef = searchParams.get('ref') || '';

  const [refInput, setRefInput] = React.useState(initialRef);
  const [booking, setBooking] = React.useState<Booking | null>(null);
  const [multiGroup, setMultiGroup] = React.useState<MultiBookingGroup | null>(null);
  const [recurringSeries, setRecurringSeries] = React.useState<RecurringBookingSeries | null>(null);
  const [history, setHistory] = React.useState<AuditEvent[]>([]);
  const [templates, setTemplates] = React.useState<DocumentTemplate[]>([]);
  const [expandedTemplateId, setExpandedTemplateId] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(Boolean(initialRef));
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [hasSearched, setHasSearched] = React.useState(Boolean(initialRef));
  const [modType, setModType] = React.useState<'CHANGE' | 'CANCELLATION' | null>(null);
  const [modEmail, setModEmail] = React.useState('');
  const [modReason, setModReason] = React.useState('');
  const [modChanges, setModChanges] = React.useState('');
  const [modSubmitting, setModSubmitting] = React.useState(false);
  const [modError, setModError] = React.useState<string | null>(null);
  const [modSuccess, setModSuccess] = React.useState<string | null>(null);
  const tzLabel = getTimezoneLabel();
  const { lang } = useLanguage();

  React.useEffect(() => {
    let active = true;
    if (!booking) {
      Promise.resolve().then(() => {
        if (!active) return;
        setTemplates([]);
        setExpandedTemplateId(null);
      });
      return () => {
        active = false;
      };
    }
    fetch(
      `/api/templates?bookingId=${encodeURIComponent(booking.id)}&hallId=${encodeURIComponent(
        booking.hallId
      )}`,
      { cache: 'no-store' }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.templates) {
          setTemplates(data.templates);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [booking]);

  const fetchBooking = React.useCallback(async (code: string) => {
    if (!code.trim()) return;
    setIsLoading(true);
    setErrorMessage(null);
    setHasSearched(true);
    setModType(null);
    setModError(null);
    setModSuccess(null);

    try {
      const res = await fetch(`/api/bookings?ref=${encodeURIComponent(code.trim())}`, {
        cache: 'no-store',
      });
      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.error || 'No matching booking request found.');
        setBooking(null);
        setMultiGroup(null);
        setRecurringSeries(null);
        setHistory([]);
      } else if (data.recurringSeries) {
        setRecurringSeries(data.recurringSeries);
        setMultiGroup(null);
        setBooking(null);
        setHistory([]);
      } else if (data.multiGroup) {
        setMultiGroup(data.multiGroup);
        setRecurringSeries(null);
        setBooking(null);
        setHistory([]);
      } else {
        setBooking(data.booking);
        setMultiGroup(null);
        setRecurringSeries(null);
        setHistory(data.history || []);
      }
    } catch {
      setErrorMessage('Network error occurred while fetching tracking details.');
      setBooking(null);
      setMultiGroup(null);
      setRecurringSeries(null);
      setHistory([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (!initialRef) return;
    let active = true;
    fetch(`/api/bookings?ref=${encodeURIComponent(initialRef.trim())}`, { cache: 'no-store' })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok) {
          setErrorMessage(data.error || 'No matching booking request found.');
          setBooking(null);
          setMultiGroup(null);
          setRecurringSeries(null);
          setHistory([]);
        } else if (data.recurringSeries) {
          setRecurringSeries(data.recurringSeries);
          setMultiGroup(null);
          setBooking(null);
          setHistory([]);
        } else if (data.multiGroup) {
          setMultiGroup(data.multiGroup);
          setRecurringSeries(null);
          setBooking(null);
          setHistory([]);
        } else {
          setBooking(data.booking);
          setMultiGroup(null);
          setRecurringSeries(null);
          setHistory(data.history || []);
        }
      })
      .catch(() => {
        if (!active) return;
        setErrorMessage('Network error occurred while fetching tracking details.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [initialRef]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchBooking(refInput);
  };

  const [nowMs, setNowMs] = React.useState<number>(0);
  React.useEffect(() => {
    Promise.resolve().then(() => setNowMs(Date.now()));
  }, [booking?.id]);

  const hoursUntilStart =
    booking && nowMs > 0
      ? (new Date(booking.startTime).getTime() - nowMs) / (1000 * 60 * 60)
      : -1;
  const canRequestChange =
    Boolean(booking) &&
    (booking?.status === 'PENDING' || booking?.status === 'APPROVED') &&
    hoursUntilStart >= 48;
  const canRequestCancellation =
    Boolean(booking) &&
    (booking?.status === 'PENDING' || booking?.status === 'APPROVED') &&
    hoursUntilStart >= 24;

  const handleModificationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking || !modType || modSubmitting) return;
    setModSubmitting(true);
    setModError(null);
    setModSuccess(null);

    try {
      const res = await fetch('/api/bookings/visitor-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referenceNumber: booking.referenceNumber,
          requesterEmail: modEmail,
          requestType: modType,
          reason: modReason,
          requestedChanges: modType === 'CHANGE' ? modChanges : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setModError(data.error || 'Unable to submit request.');
        return;
      }

      setModSuccess(data.message);
      setModType(null);
      setModReason('');
      setModChanges('');
      const refreshRes = await fetch(
        `/api/bookings?ref=${encodeURIComponent(booking.referenceNumber)}`,
        { cache: 'no-store' }
      );
      if (refreshRes.ok) {
        const refreshData = await refreshRes.json();
        setBooking(refreshData.booking);
        setHistory(refreshData.history || []);
      }
    } catch {
      setModError('Network error while submitting your request.');
    } finally {
      setModSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="civic-card p-4 bg-white border border-[#E5DFD5]">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8A8275] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={refInput}
              onChange={(e) => setRefInput(e.target.value)}
              placeholder="Enter reference number (e.g. REQ-2026-8041)"
              aria-label="Booking Reference Number"
              className="w-full pl-9 pr-4 py-2.5 text-sm rounded-md border border-[#E5DFD5] bg-[#FBF9F5] uppercase tracking-wider text-[#1C1917] placeholder:normal-case placeholder:tracking-normal focus:ring-1 focus:ring-[#1A3B2B] focus:border-[#1A3B2B]"
            />
          </div>
          <Button
            type="submit"
            variant="primary"
            isLoading={isLoading}
            className="text-xs shrink-0"
          >
            Track Status
          </Button>
        </div>
      </form>

      {!hasSearched && (
        <div className="p-4 rounded-md bg-[#F5F2EB] border border-[#E5DFD5] text-xs text-[#615B52]">
          <span className="font-semibold text-[#1C1917] block mb-1.5">
            Sample Reference Codes (for Local / Seeded Exploration):
          </span>
          <div className="flex flex-wrap gap-2">
            {[
              { ref: 'REQ-2026-8041', label: 'REQ-2026-8041 (Approved)' },
              { ref: 'REQ-2026-8150', label: 'REQ-2026-8150 (Approved)' },
              { ref: 'REQ-2026-8302', label: 'REQ-2026-8302 (Pending Review)' },
            ].map((item) => (
              <button
                key={item.ref}
                type="button"
                onClick={() => {
                  setRefInput(item.ref);
                  fetchBooking(item.ref);
                }}
                className="font-mono text-[11px] px-2.5 py-1 rounded bg-white border border-[#E5DFD5] text-[#1A3B2B] hover:border-[#1A3B2B] transition-colors"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {errorMessage && (
        <Alert variant="error" title="Record Lookup Notice">
          {errorMessage}
        </Alert>
      )}

      {recurringSeries && (
        <div className="civic-card bg-white border border-[#E5DFD5] divide-y divide-[#E5DFD5] overflow-hidden">
          <div className="p-6 bg-[#FBF9F5] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Repeat className="w-4 h-4 text-[#1A3B2B]" />
                <span className="text-xs text-[#8A8275] font-semibold uppercase">
                  Recurring Schedule ({formatRecurrenceLabel(recurringSeries.frequency)})
                </span>
                <span className="font-mono text-base font-bold text-[#1C1917] tracking-wider">
                  {recurringSeries.seriesReference}
                </span>
              </div>
              <h2 className="text-xl font-bold text-[#1C1917] tracking-tight">
                {recurringSeries.eventName}
              </h2>
              <p className="text-xs text-[#615B52] mt-0.5">
                {recurringSeries.hallName} &bull; {recurringSeries.items.length} scheduled dates &bull;{' '}
                {recurringSeries.expectedAttendees} expected guests
              </p>
            </div>
            <div className="text-left sm:text-right text-xs">
              <span className="block text-[#615B52] uppercase font-semibold">Combined Est. Total</span>
              <span className="text-xl font-bold text-[#1A3B2B]">
                ₹{recurringSeries.combinedEstimatedTotal.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div className="p-6 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#615B52]">
              All Requested Dates
            </h3>
            <div className="space-y-2.5">
              {recurringSeries.items.map((item) => (
                <div
                  key={item.bookingId}
                  className="p-3.5 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[#1A3B2B]">
                        #{item.occurrenceIndex} &bull; {item.referenceNumber}
                      </span>
                      <span className="font-bold text-[#1C1917]">{item.bookingDate}</span>
                      {item.status && (
                        <Badge
                          variant={
                            item.status === 'APPROVED'
                              ? 'success'
                              : item.status === 'REJECTED' || item.status === 'CANCELLED'
                              ? 'danger'
                              : 'warning'
                          }
                          className="text-[10px]"
                        >
                          {item.status}
                        </Badge>
                      )}
                    </div>
                    <p className="text-[#47433E]">
                      {item.startTime} – {item.endTime} ({item.durationHours}h) &bull; Est. ₹
                      {item.estimatedTotal.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <Link
                    href={`/track?ref=${encodeURIComponent(item.referenceNumber)}`}
                    onClick={() => fetchBooking(item.referenceNumber)}
                    className="text-xs font-semibold text-[#1A3B2B] hover:underline shrink-0"
                  >
                    Inspect Individual Request →
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {multiGroup && (
        <div className="civic-card bg-white border border-[#E5DFD5] divide-y divide-[#E5DFD5] overflow-hidden">
          <div className="p-6 bg-[#FBF9F5] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Layers className="w-4 h-4 text-[#1A3B2B]" />
                <span className="text-xs text-[#8A8275] font-semibold uppercase">
                  Multi-Hall Application
                </span>
                <span className="font-mono text-base font-bold text-[#1C1917] tracking-wider">
                  {multiGroup.groupReference}
                </span>
              </div>
              <h2 className="text-xl font-bold text-[#1C1917] tracking-tight">
                {multiGroup.eventName}
              </h2>
              <p className="text-xs text-[#615B52] mt-0.5">
                {multiGroup.items.length} hall/date slots &bull; {multiGroup.expectedAttendees} expected guests
              </p>
            </div>
            <div className="text-left sm:text-right text-xs">
              <span className="block text-[#615B52] uppercase font-semibold">Combined Est. Total</span>
              <span className="text-xl font-bold text-[#1A3B2B]">
                ₹{multiGroup.combinedEstimatedTotal.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div className="p-6 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#615B52]">
              Included Halls &amp; Dates
            </h3>
            <div className="space-y-2.5">
              {multiGroup.items.map((item, idx) => (
                <div
                  key={item.bookingId}
                  className="p-3.5 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[#1A3B2B]">
                        #{idx + 1} &bull; {item.referenceNumber}
                      </span>
                      <span className="font-bold text-[#1C1917]">{item.hallName}</span>
                      {item.status && (
                        <Badge
                          variant={
                            item.status === 'APPROVED'
                              ? 'success'
                              : item.status === 'REJECTED' || item.status === 'CANCELLED'
                              ? 'danger'
                              : 'warning'
                          }
                          className="text-[10px]"
                        >
                          {item.status}
                        </Badge>
                      )}
                    </div>
                    <p className="text-[#47433E]">
                      {item.bookingDate} &bull; {item.startTime} – {item.endTime} ({item.durationHours}h) &bull; Est. ₹
                      {item.estimatedTotal.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setRefInput(item.referenceNumber);
                      fetchBooking(item.referenceNumber);
                    }}
                    className="text-xs shrink-0 bg-white"
                  >
                    View Individual Request →
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {booking && (
        <div className="civic-card bg-white border border-[#E5DFD5] divide-y divide-[#E5DFD5] overflow-hidden">
          <div className="p-6 bg-[#FBF9F5] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs text-[#8A8275] font-semibold uppercase">Reference</span>
                <span className="font-mono text-base font-bold text-[#1C1917] tracking-wider">
                  {booking.referenceNumber}
                </span>
              </div>
              <h2 className="text-xl font-bold text-[#1C1917] tracking-tight">
                {booking.eventName}
              </h2>
            </div>
            <Badge status={booking.status} className="text-xs py-1 px-3 self-start sm:self-auto" />
          </div>

          <div className="p-4 bg-white">
            {(() => {
              const notice = STATUS_NOTICES[lang][booking.status];
              const variant =
                booking.status === 'APPROVED'
                  ? 'success'
                  : booking.status === 'PENDING'
                  ? 'warning'
                  : booking.status === 'REJECTED'
                  ? 'error'
                  : 'info';
              return (
                <Alert variant={variant} title={notice.headline}>
                  {notice.description}
                  {booking.decisionNotes && booking.status !== 'PENDING' && (
                    <span className="block mt-1 font-medium">
                      {booking.decisionNotes}
                    </span>
                  )}
                </Alert>
              );
            })()}
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-[#1C1917]">
            <div className="space-y-4">
              <div>
                <span className="text-[#8A8275] uppercase font-semibold block mb-1">
                  Facility
                </span>
                <div className="flex items-center gap-2 font-medium text-sm">
                  <Building className="w-4 h-4 text-[#1A3B2B]" />
                  <span>{booking.hallName || 'Community Hall'}</span>
                </div>
              </div>

              <div>
                <span className="text-[#8A8275] uppercase font-semibold block mb-1">
                  Requested Date &amp; Time Window ({tzLabel})
                </span>
                <div className="flex items-center gap-2 font-medium">
                  <Calendar className="w-4 h-4 text-[#1A3B2B]" />
                  <span>
                    {formatDateInAppTz(booking.startTime, {
                      weekday: 'short',
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}{' '}
                    ({formatTimeInAppTz(booking.startTime)} – {formatTimeInAppTz(booking.endTime)})
                  </span>
                </div>
              </div>

              <div>
                <span className="text-[#8A8275] uppercase font-semibold block mb-1">
                  Event Category &amp; Attendees
                </span>
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#1A3B2B]" />
                  <span>
                    {booking.eventType} • {booking.expectedAttendees} expected guests
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <span className="text-[#8A8275] uppercase font-semibold block mb-1">
                  Requester Contact
                </span>
                <p>
                  <strong>{booking.requesterName}</strong>
                  {booking.requesterOrg && <span> ({booking.requesterOrg})</span>}
                </p>
                <p className="text-[#615B52] font-mono">{booking.requesterEmail}</p>
                <p className="text-[#615B52]">{booking.requesterPhone}</p>
              </div>

              <div>
                <span className="text-[#8A8275] uppercase font-semibold block mb-1">
                  Review Details
                </span>
                {booking.reviewedAt ? (
                  <div className="space-y-1">
                    <p className="text-[#615B52]">
                      Decided: {formatDateInAppTz(booking.reviewedAt)}
                    </p>
                    {booking.decisionNotes && (
                      <p className="text-[#615B52] italic">
                        Notes: &ldquo;{booking.decisionNotes}&rdquo;
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-[#8A8275] italic">
                    Assigned to Facilities Intake Queue (Estimated review: 1–2 business days)
                  </p>
                )}
              </div>
            </div>
          </div>

          {(booking.status === 'APPROVED' || booking.status === 'PENDING') && (
            <div className="px-6 pt-4 bg-white">
              <ClosureRebookingBanner booking={booking} />
            </div>
          )}

          {booking.status === 'APPROVED' && (
            <div className="p-6 bg-white space-y-4">
              <BookingPassCard booking={booking} />
              <EventPlanningWorkspace booking={booking} defaultExpanded />
              <CalendarExportButtons booking={booking} />
              <VenueAccessCard bookingId={booking.id} bookingStatus={booking.status} />
              <DepositTrackingCard
                bookingId={booking.id}
                bookingReference={booking.referenceNumber}
              />
            </div>
          )}

          {(booking.status === 'PENDING' || booking.status === 'APPROVED') && (
            <div className="p-6 bg-[#FBF9F5] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#1C1917] flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#C85A32]" />
                    <span>Request a Change or Cancellation</span>
                  </h3>
                  <p className="text-[11px] text-[#615B52] mt-0.5">
                    Deadlines: Changes require <strong>48+ hours</strong> notice; cancellations require{' '}
                    <strong>24+ hours</strong> notice before start time. Approved slots remain reserved
                    until staff confirm cancellation.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!canRequestChange}
                    onClick={() => {
                      setModType(modType === 'CHANGE' ? null : 'CHANGE');
                      setModError(null);
                    }}
                    className="text-xs gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Request Change</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!canRequestCancellation}
                    onClick={() => {
                      setModType(modType === 'CANCELLATION' ? null : 'CANCELLATION');
                      setModError(null);
                    }}
                    className="text-xs gap-1.5 text-[#B42318] border-[#FECDCA] hover:bg-[#FEF3F2]"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Request Cancellation</span>
                  </Button>
                </div>
              </div>

              {!canRequestChange && !canRequestCancellation && (
                <p className="text-[11px] text-[#912018] bg-[#FEF3F2] border border-[#FECDCA] rounded p-2.5">
                  The online change (48h) and cancellation (24h) deadlines have passed for this event.
                </p>
              )}

              {modSuccess && (
                <Alert variant="success" title="Request Recorded">
                  {modSuccess}
                </Alert>
              )}

              {modError && (
                <Alert variant="error" title="Unable to Submit">
                  {modError}
                </Alert>
              )}

              {modType === 'CHANGE' && booking.status === 'APPROVED' ? (
                <div className="pt-2">
                  <BookingAmendmentPanel booking={booking} />
                </div>
              ) : modType && (
                <form
                  onSubmit={handleModificationSubmit}
                  className="p-4 rounded-lg bg-white border border-[#E5DFD5] space-y-3 text-xs"
                >
                  <div className="font-semibold text-[#1C1917]">
                    {modType === 'CHANGE'
                      ? 'Submit Booking Change Request'
                      : 'Submit Cancellation Request'}
                  </div>

                  <div>
                    <label className="block font-semibold text-[#1C1917] mb-1">
                      Registered Email Address (for verification) *
                    </label>
                    <input
                      type="email"
                      required
                      value={modEmail}
                      onChange={(e) => setModEmail(e.target.value)}
                      placeholder="Enter the email used when submitting this booking"
                      className="w-full px-3 py-2 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-xs"
                    />
                  </div>

                  {modType === 'CHANGE' && (
                    <div>
                      <label className="block font-semibold text-[#1C1917] mb-1">
                        Requested Changes (new date, time, or attendees) *
                      </label>
                      <textarea
                        required
                        rows={2}
                        value={modChanges}
                        onChange={(e) => setModChanges(e.target.value)}
                        placeholder="e.g. Move event to 14:00 – 18:00 or update expected attendees to 120."
                        className="w-full px-3 py-2 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-xs"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block font-semibold text-[#1C1917] mb-1">
                      Reason *
                    </label>
                    <textarea
                      required
                      rows={2}
                      value={modReason}
                      onChange={(e) => setModReason(e.target.value)}
                      placeholder="Briefly explain why you are requesting this change or cancellation."
                      className="w-full px-3 py-2 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-xs"
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setModType(null)}
                      className="text-xs"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      variant={modType === 'CANCELLATION' ? 'destructive' : 'primary'}
                      size="sm"
                      disabled={modSubmitting}
                      className="text-xs"
                    >
                      {modSubmitting ? 'Submitting...' : 'Notify Staff & Submit'}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}

          {templates.length > 0 && (
            <div className="p-6 bg-white space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#8A8275] flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#1A3B2B]" />
                <span>Event Rules, Setup Instructions &amp; Required Forms ({templates.length})</span>
              </h3>
              <div className="space-y-2.5">
                {templates.map((tpl) => {
                  const isExpanded = expandedTemplateId === tpl.id;
                  return (
                    <div
                      key={tpl.id}
                      className="p-3.5 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] space-y-2 text-xs"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[#1C1917]">{tpl.title}</span>
                            <Badge variant="warning" className="text-[10px]">
                              {tpl.category.replace(/_/g, ' ')}
                            </Badge>
                          </div>
                          {tpl.description && (
                            <p className="text-[#615B52] mt-0.5">{tpl.description}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {tpl.contentText && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setExpandedTemplateId(isExpanded ? null : tpl.id)
                              }
                              className="text-xs gap-1 bg-white"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              {isExpanded ? 'Hide' : 'View'}
                            </Button>
                          )}
                          <a href={`/api/templates?downloadId=${encodeURIComponent(tpl.id)}`}>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="text-xs gap-1 bg-white"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Download
                            </Button>
                          </a>
                        </div>
                      </div>
                      {isExpanded && tpl.contentText && (
                        <pre className="whitespace-pre-wrap font-sans text-xs text-[#1C1917] bg-white p-3 rounded border border-[#E5DFD5]">
                          {tpl.contentText}
                        </pre>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {history.length > 0 && (
            <div className="p-6 bg-white space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#8A8275] flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-[#1A3B2B]" />
                  <span>Application Status Timeline ({history.length})</span>
                </h3>
                <span className="text-[11px] text-[#615B52]">
                  Timestamps shown in {tzLabel}
                </span>
              </div>

              <ol className="relative border-l-2 border-[#E5DFD5] ml-2.5 space-y-4">
                {history.map((ev) => {
                  const actionUpper = ev.action.toUpperCase();
                  let stageLabel = 'Update';
                  let stageVariant: 'default' | 'success' | 'warning' | 'danger' = 'default';

                  if (actionUpper.includes('SUBMIT') || actionUpper.includes('CREATE')) {
                    stageLabel = 'Submitted';
                  } else if (actionUpper.includes('REQUEST_CHANGES') || actionUpper.includes('INFO')) {
                    stageLabel = 'More Info Requested';
                    stageVariant = 'warning';
                  } else if (actionUpper.includes('APPROVE')) {
                    stageLabel = 'Approved';
                    stageVariant = 'success';
                  } else if (actionUpper.includes('REJECT') || actionUpper.includes('DECLINE')) {
                    stageLabel = 'Declined';
                    stageVariant = 'danger';
                  } else if (actionUpper.includes('CANCEL')) {
                    stageLabel = 'Cancelled';
                    stageVariant = 'danger';
                  } else if (ev.entityType === 'Payment' || actionUpper.includes('PAID') || actionUpper.includes('REFUND')) {
                    stageLabel = actionUpper.includes('REFUND') ? 'Refund' : 'Payment';
                    stageVariant = 'success';
                  } else if (ev.entityType === 'CheckIn' || actionUpper.includes('CHECKED_IN') || actionUpper.includes('COMPLETED')) {
                    stageLabel = actionUpper.includes('COMPLETED') ? 'Completed & Inspected' : 'Checked In';
                    stageVariant = 'success';
                  } else if (ev.entityType === 'Feedback') {
                    stageLabel = 'Feedback';
                  }

                  const noteText =
                    (typeof ev.metadata?.decisionNotes === 'string' && ev.metadata.decisionNotes) ||
                    (typeof ev.metadata?.reason === 'string' && ev.metadata.reason) ||
                    (typeof ev.metadata?.notes === 'string' && ev.metadata.notes) ||
                    null;

                  return (
                    <li key={ev.id} className="pl-5 relative">
                      <span
                        className={`w-2.5 h-2.5 rounded-full absolute -left-[6px] top-1.5 ring-4 ring-white ${
                          stageVariant === 'success'
                            ? 'bg-[#1A3B2B]'
                            : stageVariant === 'danger'
                            ? 'bg-[#B42318]'
                            : stageVariant === 'warning'
                            ? 'bg-[#C85A32]'
                            : 'bg-[#8A8275]'
                        }`}
                      />
                      <div className="p-3 rounded-md bg-[#FBF9F5] border border-[#E5DFD5] space-y-1 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant={stageVariant} className="text-[10px]">
                              {stageLabel}
                            </Badge>
                            <span className="text-[11px] font-semibold text-[#615B52]">
                              {ev.actorEmail}
                            </span>
                          </div>
                          <span className="text-[11px] text-[#8A8275]">
                            {formatDateTimeInAppTz(ev.timestamp)}
                          </span>
                        </div>
                        <p className="font-semibold text-[#1C1917]">{ev.summary}</p>
                        {noteText && (
                          <p className="text-[11px] text-[#47433E] bg-white px-2.5 py-1.5 rounded border border-[#E5DFD5]">
                            <strong>Decision / Notes:</strong> {noteText}
                          </p>
                        )}
                        {typeof ev.metadata?.requestedChanges === 'string' &&
                          ev.metadata.requestedChanges && (
                            <p className="text-[11px] text-[#47433E] bg-white px-2.5 py-1.5 rounded border border-[#E5DFD5]">
                              <strong>Requested Information / Changes:</strong> {ev.metadata.requestedChanges}
                            </p>
                          )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          <div className="p-4 bg-[#FBF9F5] flex items-center justify-between">
            <span className="text-[11px] text-[#8A8275]">
              Submitted on {formatDateInAppTz(booking.createdAt)}
            </span>
            <Link href="/halls">
              <Button variant="outline" size="sm" className="text-xs">
                Browse Other Halls
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
