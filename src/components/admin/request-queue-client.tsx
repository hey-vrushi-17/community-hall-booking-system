'use client';

import * as React from 'react';
import {
  Search,
  CheckCircle2,
  XCircle,
  Eye,
  FileText,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Mail,
  Loader2,
  Repeat,
  RefreshCw,
  SlidersHorizontal,
  History,
  Settings,
} from 'lucide-react';
import Link from 'next/link';
import {
  ApprovalWorkflowStage,
  AuditEvent,
  Booking,
  BookingAmendment,
  BookingApprovalProgress,
  BookingCancellationRequest,
  BookingPaymentRecord,
  Hall,
  MultiBookingGroup,
  RecurringBookingConflictInfo,
  RecurringBookingSeries,
  UploadedBookingDocument,
} from '@/types';
import { ApprovalProgressTimeline } from '@/components/halls/approval-progress-timeline';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DecisionModal } from './decision-modal';
import { formatDateInAppTz, formatDateTimeInAppTz, formatTimeInAppTz, getTimezoneLabel } from '@/lib/utils/timezone';
import { formatRecurrenceLabel } from '@/lib/utils/recurrence';

interface RequestQueueClientProps {
  initialBookings: Booking[];
  halls: Hall[];
  initialRecurringSeries?: RecurringBookingSeries[];
  initialMultiGroups?: MultiBookingGroup[];
  initialAmendments?: BookingAmendment[];
  initialCancellationRequests?: BookingCancellationRequest[];
  initialChangeHistory?: AuditEvent[];
  assignedReviewBookingIds?: string[];
}

const PAGE_SIZE = 10;

export function RequestQueueClient({
  initialBookings,
  halls,
  initialRecurringSeries = [],
  initialMultiGroups = [],
  initialAmendments = [],
  initialCancellationRequests = [],
  initialChangeHistory = [],
  assignedReviewBookingIds = [],
}: RequestQueueClientProps) {
  const [bookings, setBookings] = React.useState<Booking[]>(initialBookings);
  const [cancellationList, setCancellationList] = React.useState<BookingCancellationRequest[]>(
    initialCancellationRequests
  );
  const [selectedCancellation, setSelectedCancellation] =
    React.useState<BookingCancellationRequest | null>(
      initialCancellationRequests[0] || null
    );
  const [cancellationDecisionNotes, setCancellationDecisionNotes] = React.useState('');
  const [cancellationActionLoading, setCancellationActionLoading] = React.useState(false);
  const [cancellationActionError, setCancellationActionError] = React.useState<string | null>(null);
  const [changeHistory, setChangeHistory] = React.useState<AuditEvent[]>(initialChangeHistory);
  const [amendmentsList, setAmendmentsList] = React.useState<BookingAmendment[]>(initialAmendments);
  const [selectedAmendment, setSelectedAmendment] = React.useState<BookingAmendment | null>(null);
  const [amendmentDecisionNotes, setAmendmentDecisionNotes] = React.useState('');
  const [amendmentActionLoading, setAmendmentActionLoading] = React.useState(false);
  const [amendmentActionError, setAmendmentActionError] = React.useState<string | null>(null);
  const [recurringSeriesList, setRecurringSeriesList] = React.useState<RecurringBookingSeries[]>(
    initialRecurringSeries
  );
  const [multiGroupsList, setMultiGroupsList] = React.useState<MultiBookingGroup[]>(
    initialMultiGroups
  );
  const [selectedMultiGroup, setSelectedMultiGroup] = React.useState<MultiBookingGroup | null>(
    initialMultiGroups[0] || null
  );
  const [multiDecisionNotes, setMultiDecisionNotes] = React.useState('');
  const [multiActionLoading, setMultiActionLoading] = React.useState(false);
  const [multiActionError, setMultiActionError] = React.useState<string | null>(null);
  const [selectedSeries, setSelectedSeries] = React.useState<RecurringBookingSeries | null>(null);
  const [seriesConflicts, setSeriesConflicts] = React.useState<RecurringBookingConflictInfo[]>([]);
  const [seriesConflictsLoading, setSeriesConflictsLoading] = React.useState(false);
  const [seriesDecisionNotes, setSeriesDecisionNotes] = React.useState('');
  const [seriesActionLoading, setSeriesActionLoading] = React.useState(false);
  const [seriesActionError, setSeriesActionError] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<string>('PENDING');
  const [hallFilter, setHallFilter] = React.useState<string>('ALL');
  const [page, setPage] = React.useState(1);
  const [selectedBooking, setSelectedBooking] = React.useState<Booking | null>(null);
  const [decisionMode, setDecisionMode] = React.useState<
    'approve' | 'reject' | 'request_changes' | 'confirm_cancel' | null
  >(null);
  const [feedbackMessage, setFeedbackMessage] = React.useState<string | null>(null);
  const [feedbackVariant, setFeedbackVariant] = React.useState<'success' | 'warning'>('success');
  const [selectedDocs, setSelectedDocs] = React.useState<UploadedBookingDocument[]>([]);
  const [docRejectReasons, setDocRejectReasons] = React.useState<Record<string, string>>({});
  const [docVerifyLoadingId, setDocVerifyLoadingId] = React.useState<string | null>(null);
  const [docVerifyError, setDocVerifyError] = React.useState<string | null>(null);
  const [assignedReviewIds, setAssignedReviewIds] = React.useState<string[]>(
    assignedReviewBookingIds
  );
  const [workflowState, setWorkflowState] = React.useState<{
    progress: BookingApprovalProgress;
    currentStage: ApprovalWorkflowStage | null;
    canCurrentUserReview: boolean;
  } | null>(null);
  const [workflowNotes, setWorkflowNotes] = React.useState('');
  const [workflowLoading, setWorkflowLoading] = React.useState(false);
  const [workflowError, setWorkflowError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!selectedBooking) return;
    let active = true;
    fetch(`/api/admin/bookings/${encodeURIComponent(selectedBooking.id)}/workflow-review`, {
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.progress) {
          setWorkflowState({
            progress: data.progress,
            currentStage: data.currentStage || null,
            canCurrentUserReview: Boolean(data.canCurrentUserReview),
          });
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [selectedBooking]);

  const handleStageReview = async (decision: 'APPROVED' | 'REJECTED') => {
    if (!selectedBooking) return;
    setWorkflowLoading(true);
    setWorkflowError(null);
    try {
      const res = await fetch(
        `/api/admin/bookings/${encodeURIComponent(selectedBooking.id)}/workflow-review`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ decision, decisionNotes: workflowNotes }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setWorkflowError(data?.error || 'Failed to record stage review.');
        return;
      }
      if (data.progress) {
        setWorkflowState((prev) =>
          prev
            ? {
                ...prev,
                progress: data.progress,
              }
            : null
        );
      }
      if (data.booking) {
        setSelectedBooking(data.booking);
        setBookings((prev) =>
          prev.map((b) => (b.id === data.booking.id ? data.booking : b))
        );
      }
      setAssignedReviewIds((prev) => prev.filter((id) => id !== selectedBooking.id));
      setWorkflowNotes('');
      setFeedbackMessage(
        data.finalized
          ? `Final decision recorded for ${selectedBooking.referenceNumber}.`
          : `Approved current workflow stage for ${selectedBooking.referenceNumber}. Advanced to next stage.`
      );
      setTimeout(() => setFeedbackMessage(null), 6000);
    } catch {
      setWorkflowError('Network error while submitting stage review.');
    } finally {
      setWorkflowLoading(false);
    }
  };

  const handleVerifyDocument = async (
    bookingId: string,
    documentId: string,
    decision: 'VERIFIED' | 'REJECTED_REPLACEMENT_REQUIRED'
  ) => {
    setDocVerifyLoadingId(documentId);
    setDocVerifyError(null);
    try {
      const res = await fetch(
        `/api/admin/bookings/${encodeURIComponent(bookingId)}/documents/verify`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            documentId,
            decision,
            reason: docRejectReasons[documentId] || '',
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setDocVerifyError(data?.error || 'Failed to update document verification.');
        return;
      }
      if (data.document) {
        setSelectedDocs((prev) =>
          prev.map((d) => (d.id === documentId ? data.document : d))
        );
      }
      setFeedbackMessage(
        decision === 'VERIFIED'
          ? 'Document marked as Verified.'
          : 'Document rejected and customer notified to upload a replacement.'
      );
      setTimeout(() => setFeedbackMessage(null), 6000);
    } catch {
      setDocVerifyError('Network error while verifying document.');
    } finally {
      setDocVerifyLoadingId(null);
    }
  };
  const [selectedPayment, setSelectedPayment] = React.useState<BookingPaymentRecord | null>(null);
  const [refundAmount, setRefundAmount] = React.useState('');
  const [refundReason, setRefundReason] = React.useState('');
  const [refundState, setRefundState] = React.useState<{
    status: 'idle' | 'loading' | 'success' | 'error';
    message?: string;
  }>({ status: 'idle' });
  const [resendState, setResendState] = React.useState<{
    status: 'idle' | 'loading' | 'success' | 'error';
    message?: string;
  }>({ status: 'idle' });
  const tzLabel = getTimezoneLabel();

  React.useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setResendState({ status: 'idle' });
      setRefundState({ status: 'idle' });
      setRefundAmount('');
      setRefundReason('');
      if (!selectedBooking) {
        setSelectedDocs([]);
        setSelectedPayment(null);
      }
    });
    if (!selectedBooking) {
      return () => {
        active = false;
      };
    }
    fetch(`/api/bookings/documents?bookingId=${encodeURIComponent(selectedBooking.id)}`, {
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active) setSelectedDocs(data?.documents || []);
      })
      .catch(() => {
        if (active) setSelectedDocs([]);
      });
    fetch(`/api/payments?bookingId=${encodeURIComponent(selectedBooking.id)}`, {
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active) setSelectedPayment(data?.payment || null);
      })
      .catch(() => {
        if (active) setSelectedPayment(null);
      });
    return () => {
      active = false;
    };
  }, [selectedBooking]);

  const filteredBookings = React.useMemo(() => {
    return bookings.filter((b) => {
      if (statusFilter === 'MY_REVIEWS') {
        if (b.status !== 'PENDING' || !assignedReviewIds.includes(b.id)) {
          return false;
        }
      } else if (statusFilter !== 'ALL' && b.status !== statusFilter) {
        return false;
      }

      if (hallFilter !== 'ALL' && b.hallId !== hallFilter) {
        return false;
      }

      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase().trim();
        const matchRef = b.referenceNumber.toLowerCase().includes(q);
        const matchEvent = b.eventName.toLowerCase().includes(q);
        const matchRequester = b.requesterName.toLowerCase().includes(q);
        const matchEmail = b.requesterEmail.toLowerCase().includes(q);
        const matchHall = (b.hallName || '').toLowerCase().includes(q);
        if (!matchRef && !matchEvent && !matchRequester && !matchEmail && !matchHall) {
          return false;
        }
      }

      return true;
    });
  }, [bookings, statusFilter, hallFilter, searchQuery, assignedReviewIds]);

  const totalPages = Math.max(1, Math.ceil(filteredBookings.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedBookings = filteredBookings.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const pendingCount = bookings.filter((b) => b.status === 'PENDING').length;
  const approvedCount = bookings.filter((b) => b.status === 'APPROVED').length;
  const rejectedCount = bookings.filter((b) => b.status === 'REJECTED').length;
  const recurringPendingCount = recurringSeriesList.filter((s) =>
    s.items.some((it) => (it.status || 'PENDING') === 'PENDING')
  ).length;
  const multiPendingCount = multiGroupsList.filter(
    (g) => (g.status || 'PENDING') === 'PENDING'
  ).length;
  const cancellationPendingCount = cancellationList.filter((c) => c.status === 'PENDING').length;

  const filteredCancellations = React.useMemo(() => {
    return cancellationList.filter((c) => {
      if (hallFilter !== 'ALL' && c.hallId !== hallFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          c.requestReference.toLowerCase().includes(q) ||
          c.bookingReference.toLowerCase().includes(q) ||
          c.requesterName.toLowerCase().includes(q) ||
          c.hallName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [cancellationList, hallFilter, searchQuery]);

  const handleCancellationDecision = async (decision: 'APPROVED' | 'REJECTED') => {
    if (!selectedCancellation || cancellationActionLoading) return;
    setCancellationActionLoading(true);
    setCancellationActionError(null);
    try {
      const res = await fetch('/api/admin/cancellations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId: selectedCancellation.id,
          decision,
          decisionNotes: cancellationDecisionNotes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCancellationActionError(data.error || 'Failed to process cancellation decision.');
        return;
      }
      if (data.request) {
        setSelectedCancellation(data.request);
        setCancellationList((prev) =>
          prev.map((c) => (c.id === data.request.id ? data.request : c))
        );
      }
      if (data.booking) {
        setBookings((prev) =>
          prev.map((b) => (b.id === data.booking.id ? data.booking : b))
        );
      }
      setCancellationDecisionNotes('');
      setFeedbackMessage(data.message || 'Cancellation decision saved.');
      fetch('/api/admin/cancellations', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.changeHistory)) setChangeHistory(d.changeHistory);
        })
        .catch(() => undefined);
    } catch {
      setCancellationActionError('Network error while processing cancellation decision.');
    } finally {
      setCancellationActionLoading(false);
    }
  };

  const amendmentPendingCount = amendmentsList.filter((a) => a.status === 'PENDING').length;

  const filteredAmendments = React.useMemo(() => {
    return amendmentsList.filter((a) => {
      if (hallFilter !== 'ALL' && a.hallId !== hallFilter) return false;
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase().trim();
        const matchRef = a.amendmentReference.toLowerCase().includes(q);
        const matchBookingRef = a.bookingReference.toLowerCase().includes(q);
        const matchRequester = a.requesterName.toLowerCase().includes(q);
        const matchEmail = a.requesterEmail.toLowerCase().includes(q);
        const matchHall = a.hallName.toLowerCase().includes(q);
        if (!matchRef && !matchBookingRef && !matchRequester && !matchEmail && !matchHall) {
          return false;
        }
      }
      return true;
    });
  }, [amendmentsList, hallFilter, searchQuery]);

  const handleAmendmentDecision = async (action: 'approve' | 'reject') => {
    if (!selectedAmendment || amendmentActionLoading) return;
    setAmendmentActionLoading(true);
    setAmendmentActionError(null);
    try {
      const res = await fetch(
        `/api/admin/amendments/${encodeURIComponent(selectedAmendment.id)}/${action}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            decisionNotes: amendmentDecisionNotes.trim() || undefined,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setAmendmentActionError(data.error || `Failed to ${action} booking amendment.`);
        return;
      }
      if (data.amendment) {
        setSelectedAmendment(data.amendment);
        setAmendmentsList((prev) =>
          prev.map((a) => (a.id === data.amendment.id ? data.amendment : a))
        );
      }
      if (data.booking) {
        setBookings((prev) =>
          prev.map((b) => (b.id === data.booking.id ? data.booking : b))
        );
      }
      setFeedbackVariant('success');
      setFeedbackMessage(data.message || 'Booking amendment updated.');
      setTimeout(() => setFeedbackMessage(null), 7000);
    } catch {
      setAmendmentActionError('Network error while processing amendment decision.');
    } finally {
      setAmendmentActionLoading(false);
    }
  };

  const filteredMultiGroups = React.useMemo(() => {
    return multiGroupsList.filter((g) => {
      if (hallFilter !== 'ALL' && !g.items.some((it) => it.hallId === hallFilter)) return false;
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase().trim();
        const matches =
          g.groupReference.toLowerCase().includes(q) ||
          g.eventName.toLowerCase().includes(q) ||
          g.requesterName.toLowerCase().includes(q) ||
          g.items.some((it) => it.hallName.toLowerCase().includes(q));
        if (!matches) return false;
      }
      return true;
    });
  }, [multiGroupsList, hallFilter, searchQuery]);

  const handleMultiGroupDecision = async (action: 'approve' | 'reject') => {
    if (!selectedMultiGroup) return;
    setMultiActionLoading(true);
    setMultiActionError(null);
    try {
      const res = await fetch(
        `/api/admin/multi-bookings/${encodeURIComponent(selectedMultiGroup.id)}/${action}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ decisionNotes: multiDecisionNotes }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setMultiActionError(data?.error || `Failed to ${action} multi-hall group.`);
        return;
      }
      if (data.group) {
        setMultiGroupsList((prev) =>
          prev.map((item) => (item.id === data.group.id ? data.group : item))
        );
        setSelectedMultiGroup(data.group);
        setBookings((prev) =>
          prev.map((b) => {
            const match = data.group.items.find(
              (it: MultiBookingGroup['items'][number]) => it.bookingId === b.id
            );
            return match ? { ...b, status: match.status } : b;
          })
        );
      }
      setFeedbackMessage(
        action === 'approve'
          ? `Atomically approved all halls in ${selectedMultiGroup.groupReference}.`
          : `Declined multi-hall group ${selectedMultiGroup.groupReference}.`
      );
      setTimeout(() => setFeedbackMessage(null), 7000);
    } catch {
      setMultiActionError('Network error while processing multi-hall group decision.');
    } finally {
      setMultiActionLoading(false);
    }
  };

  const filteredRecurringSeries = React.useMemo(() => {
    return recurringSeriesList.filter((s) => {
      if (hallFilter !== 'ALL' && s.hallId !== hallFilter) return false;
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase().trim();
        const matchRef = s.seriesReference.toLowerCase().includes(q);
        const matchEvent = s.eventName.toLowerCase().includes(q);
        const matchRequester = s.requesterName.toLowerCase().includes(q);
        const matchEmail = s.requesterEmail.toLowerCase().includes(q);
        const matchHall = s.hallName.toLowerCase().includes(q);
        if (!matchRef && !matchEvent && !matchRequester && !matchEmail && !matchHall) {
          return false;
        }
      }
      return true;
    });
  }, [recurringSeriesList, hallFilter, searchQuery]);

  const loadSeriesConflicts = React.useCallback(async (seriesId: string) => {
    setSeriesConflictsLoading(true);
    setSeriesActionError(null);
    try {
      const res = await fetch(
        `/api/admin/recurring-bookings/${encodeURIComponent(seriesId)}/check-conflicts`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (res.ok && data.series) {
        setSelectedSeries(data.series);
        setSeriesConflicts(data.conflicts || []);
        setRecurringSeriesList((prev) =>
          prev.map((item) => (item.id === data.series.id ? data.series : item))
        );
      } else {
        setSeriesActionError(data.error || 'Unable to check schedule conflicts.');
      }
    } catch {
      setSeriesActionError('Network error while checking recurring schedule conflicts.');
    } finally {
      setSeriesConflictsLoading(false);
    }
  }, []);

  // Conflicts are loaded on series selection and via Re-check Conflicts button

  const handleApproveSeries = async (skipConflicts: boolean) => {
    if (!selectedSeries || seriesActionLoading) return;
    setSeriesActionLoading(true);
    setSeriesActionError(null);
    try {
      const res = await fetch(
        `/api/admin/recurring-bookings/${encodeURIComponent(selectedSeries.id)}/approve`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            decisionNotes: seriesDecisionNotes.trim() || undefined,
            skipConflicts,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setSeriesActionError(data.error || 'Failed to approve recurring schedule.');
        await loadSeriesConflicts(selectedSeries.id);
        return;
      }
      if (data.series) {
        setSelectedSeries(data.series);
        setRecurringSeriesList((prev) =>
          prev.map((item) => (item.id === data.series.id ? data.series : item))
        );
        const approvedSet = new Set<string>(data.approvedDates || []);
        setBookings((prev) =>
          prev.map((b) => {
            const match = data.series.items.find(
              (it: { bookingId: string; bookingDate: string }) =>
                it.bookingId === b.id && approvedSet.has(it.bookingDate)
            );
            return match ? { ...b, status: 'APPROVED' } : b;
          })
        );
      }
      await loadSeriesConflicts(selectedSeries.id);
      setFeedbackVariant('success');
      setFeedbackMessage(data.message || 'Recurring schedule approved.');
      setTimeout(() => setFeedbackMessage(null), 7000);
    } catch {
      setSeriesActionError('Network error while approving recurring schedule.');
    } finally {
      setSeriesActionLoading(false);
    }
  };

  const handleRejectSeries = async () => {
    if (!selectedSeries || seriesActionLoading) return;
    setSeriesActionLoading(true);
    setSeriesActionError(null);
    try {
      const res = await fetch(
        `/api/admin/recurring-bookings/${encodeURIComponent(selectedSeries.id)}/reject`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            decisionNotes:
              seriesDecisionNotes.trim() ||
              'Recurring schedule declined by municipal facility administrator.',
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setSeriesActionError(data.error || 'Failed to decline recurring schedule.');
        return;
      }
      if (data.series) {
        setSelectedSeries(data.series);
        setRecurringSeriesList((prev) =>
          prev.map((item) => (item.id === data.series.id ? data.series : item))
        );
        const seriesIds = new Set(data.series.items.map((it: { bookingId: string }) => it.bookingId));
        setBookings((prev) =>
          prev.map((b) => (seriesIds.has(b.id) && b.status === 'PENDING' ? { ...b, status: 'REJECTED' } : b))
        );
      }
      await loadSeriesConflicts(selectedSeries.id);
      setFeedbackVariant('success');
      setFeedbackMessage(data.message || 'Recurring schedule declined.');
      setTimeout(() => setFeedbackMessage(null), 7000);
    } catch {
      setSeriesActionError('Network error while declining recurring schedule.');
    } finally {
      setSeriesActionLoading(false);
    }
  };

  // Detect overlap against already-approved bookings in memory for helpful preview
  const selectedConflicts = React.useMemo(() => {
    if (!selectedBooking || selectedBooking.status !== 'PENDING') return [];
    const s = new Date(selectedBooking.startTime).getTime();
    const e = new Date(selectedBooking.endTime).getTime();
    return bookings.filter((other) => {
      if (other.id === selectedBooking.id || other.hallId !== selectedBooking.hallId || other.status !== 'APPROVED') {
        return false;
      }
      const os = new Date(other.startTime).getTime();
      const oe = new Date(other.endTime).getTime();
      return s < oe && e > os;
    });
  }, [bookings, selectedBooking]);

  const handleDecisionSuccess = (
    updated: Booking,
    emailNotification?: { sent: boolean; provider?: string; reason?: string }
  ) => {
    setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    if (statusFilter !== 'RECURRING') {
      setSelectedBooking(updated);
    } else if (selectedSeries) {
      loadSeriesConflicts(selectedSeries.id);
    }
    if (emailNotification && !emailNotification.sent) {
      setFeedbackVariant('warning');
      setFeedbackMessage(
        `Booking ${updated.referenceNumber} is saved as ${updated.status}, but email delivery failed (${emailNotification.reason || 'check server email config'}). Use "Resend Notification Email" below to retry.`
      );
      setResendState({
        status: 'error',
        message: `Email failed (${emailNotification.reason || 'check server config'}). Booking remains ${updated.status}.`,
      });
    } else {
      setFeedbackVariant('success');
      setFeedbackMessage(
        emailNotification?.sent
          ? `Booking ${updated.referenceNumber} updated to ${updated.status} and notification email sent.`
          : `Booking ${updated.referenceNumber} status successfully updated to ${updated.status}.`
      );
      if (emailNotification?.sent) {
        setResendState({
          status: 'success',
          message: `Notification email sent (${emailNotification.provider || 'email'}).`,
        });
      }
    }
    setTimeout(() => setFeedbackMessage(null), 7000);
  };

  const handleResendEmail = async (bookingId: string) => {
    setResendState({ status: 'loading' });
    try {
      const res = await fetch(`/api/admin/bookings/${encodeURIComponent(bookingId)}/resend-email`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setResendState({
          status: 'error',
          message: data.error || 'Email delivery failed. Booking status remains unchanged.',
        });
        return;
      }
      setResendState({
        status: 'success',
        message: data.message || 'Notification email resent successfully.',
      });
    } catch {
      setResendState({
        status: 'error',
        message: 'Network error while resending email. Booking status remains unchanged.',
      });
    }
  };

  const handleIssueRefund = async (bookingId: string) => {
    setRefundState({ status: 'loading' });
    try {
      const res = await fetch(`/api/admin/bookings/${encodeURIComponent(bookingId)}/refund`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Number(refundAmount) || undefined,
          reason: refundReason || 'Refund processed by administration',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setRefundState({
          status: 'error',
          message: data.error || 'Unable to process refund.',
        });
        return;
      }
      if (data.payment) setSelectedPayment(data.payment);
      setRefundAmount('');
      setRefundReason('');
      setRefundState({
        status: 'success',
        message: data.message || 'Refund processed and receipt sent.',
      });
    } catch {
      setRefundState({
        status: 'error',
        message: 'Network error while processing refund.',
      });
    }
  };

  return (
    <div className="space-y-6">
      {feedbackMessage && (
        <div
          className={`p-3 rounded-md text-xs font-semibold flex items-center justify-between gap-3 border ${
            feedbackVariant === 'warning'
              ? 'bg-[#FAEEE8] border-[#F1CEBF] text-[#9A3412]'
              : 'bg-[#EBF3EE] border-[#CDE3D5] text-[#1A3B2B]'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedbackVariant === 'warning' ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{feedbackMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackMessage(null)}
            className="text-xs underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="civic-card p-4 bg-white border border-[#E5DFD5] space-y-4">
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E5DFD5] pb-3">
          {[
            { key: 'PENDING', label: 'Pending Review', count: pendingCount, highlight: true },
            { key: 'MY_REVIEWS', label: 'My Pending Reviews', count: assignedReviewIds.length, highlight: assignedReviewIds.length > 0 },
            { key: 'MULTI', label: 'Multi-Hall Groups', count: multiPendingCount, highlight: multiPendingCount > 0 },
            { key: 'RECURRING', label: 'Recurring Schedules', count: recurringPendingCount, highlight: recurringPendingCount > 0 },
            { key: 'AMENDMENTS', label: 'Reschedules & Amendments', count: amendmentPendingCount, highlight: amendmentPendingCount > 0 },
            { key: 'CANCELLATIONS', label: 'Cancellations', count: cancellationPendingCount, highlight: cancellationPendingCount > 0 },
            { key: 'HISTORY', label: 'Change History', count: changeHistory.length },
            { key: 'APPROVED', label: 'Approved', count: approvedCount },
            { key: 'REJECTED', label: 'Declined', count: rejectedCount },
            { key: 'ALL', label: 'All Requests', count: bookings.length },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setStatusFilter(tab.key);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                statusFilter === tab.key
                  ? 'bg-[#1A3B2B] text-white shadow-xs'
                  : 'bg-[#FBF9F5] text-[#615B52] hover:text-[#1C1917] border border-[#E5DFD5]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                  statusFilter === tab.key
                    ? tab.highlight
                      ? 'bg-[#C85A32] text-white'
                      : 'bg-white/20 text-white'
                    : 'bg-[#E5DFD5] text-[#1C1917]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#8A8275]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search reference (REQ-...), event name, or requester email..."
              aria-label="Search booking requests"
              className="w-full pl-9 pr-3 py-2 text-xs rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-[#1C1917] focus:ring-1 focus:ring-[#1A3B2B] focus:border-[#1A3B2B]"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <select
              value={hallFilter}
              onChange={(e) => {
                setHallFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by facility"
              className="text-xs px-3 py-2 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-[#1C1917] focus:ring-1 focus:ring-[#1A3B2B] w-full sm:w-52"
            >
              <option value="ALL">All Facilities</option>
              {halls.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>

            {(searchQuery || hallFilter !== 'ALL' || statusFilter !== 'PENDING') && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  setHallFilter('ALL');
                  setStatusFilter('PENDING');
                  setPage(1);
                }}
                className="text-xs shrink-0 gap-1 text-[#615B52]"
                title="Reset filters"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      {statusFilter === 'AMENDMENTS' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            <div className="flex items-center justify-between text-xs text-[#615B52] px-1">
              <span>
                Showing <strong>{filteredAmendments.length}</strong> amendment request
                {filteredAmendments.length === 1 ? '' : 's'}
              </span>
            </div>

            {filteredAmendments.length === 0 ? (
              <div className="civic-card p-12 bg-white border border-[#E5DFD5] text-center space-y-2">
                <SlidersHorizontal className="w-10 h-10 text-[#1A3B2B] mx-auto" />
                <h4 className="text-base font-bold text-[#1C1917]">No Amendment Requests</h4>
                <p className="text-xs text-[#615B52] max-w-sm mx-auto">
                  No booking amendment requests currently match your filters.
                </p>
              </div>
            ) : (
              <div className="civic-card bg-white border border-[#E5DFD5] overflow-hidden divide-y divide-[#E5DFD5]">
                {filteredAmendments.map((amd) => {
                  const isSelected = selectedAmendment?.id === amd.id;
                  return (
                    <button
                      key={amd.id}
                      type="button"
                      onClick={() => {
                        setSelectedAmendment(amd);
                        setAmendmentDecisionNotes('');
                        setAmendmentActionError(null);
                      }}
                      className={`w-full text-left p-4 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isSelected
                          ? 'bg-[#EBF3EE]/60 border-l-4 border-l-[#1A3B2B]'
                          : 'hover:bg-[#FBF9F5]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#1A3B2B]">
                            {amd.amendmentReference}
                          </span>
                          <span className="font-mono text-[11px] text-[#615B52]">
                            ({amd.bookingReference})
                          </span>
                          <Badge
                            variant={
                              amd.status === 'APPROVED'
                                ? 'success'
                                : amd.status === 'REJECTED'
                                ? 'danger'
                                : 'warning'
                            }
                            className="text-[10px]"
                          >
                            {amd.status}
                          </Badge>
                        </div>
                        <h4 className="text-sm font-bold text-[#1C1917]">{amd.hallName}</h4>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#615B52]">
                          <span>{amd.requesterName}</span>
                          <span>•</span>
                          <span>
                            {amd.requestedDate} ({amd.requestedStartTime}–{amd.requestedEndTime})
                          </span>
                          <span>•</span>
                          <span className="font-semibold text-[#1A3B2B]">
                            Revised ₹{amd.revisedEstimatedTotal.toLocaleString('en-IN')} (
                            {amd.priceDifference >= 0 ? '+' : ''}₹
                            {amd.priceDifference.toLocaleString('en-IN')})
                          </span>
                        </div>
                      </div>

                      <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#CDC5B7] bg-white text-xs font-medium text-[#1C1917] self-start sm:self-auto shrink-0">
                        <Eye className="w-3.5 h-3.5" />
                        <span>{isSelected ? 'Reviewing' : 'Inspect'}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-4">
            {selectedAmendment ? (
              <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4 sticky top-24 text-xs">
                <div className="border-b border-[#E5DFD5] pb-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#1A3B2B]">
                      {selectedAmendment.amendmentReference}
                    </span>
                    <Badge
                      variant={
                        selectedAmendment.status === 'APPROVED'
                          ? 'success'
                          : selectedAmendment.status === 'REJECTED'
                          ? 'danger'
                          : 'warning'
                      }
                    >
                      {selectedAmendment.status}
                    </Badge>
                  </div>
                  <h3 className="text-base font-bold text-[#1C1917]">
                    {selectedAmendment.hallName}
                  </h3>
                  <p className="text-[#615B52]">
                    Booking: <strong className="font-mono">{selectedAmendment.bookingReference}</strong> &bull;{' '}
                    {selectedAmendment.requesterName}
                  </p>
                </div>

                {amendmentActionError && (
                  <div className="p-3 rounded-md bg-[#FEF3F2] border border-[#FECDCA] text-[#912018]">
                    {amendmentActionError}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 p-3 rounded-md bg-[#FBF9F5] border border-[#E5DFD5]">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase text-[#8A8275] block">
                      Current Approved
                    </span>
                    <div>{selectedAmendment.originalDate}</div>
                    <div className="font-mono">
                      {selectedAmendment.originalStartTime}–{selectedAmendment.originalEndTime}
                    </div>
                    <div>{selectedAmendment.originalAttendees} guests</div>
                    <div className="font-semibold">
                      Est. ₹{selectedAmendment.originalEstimatedTotal.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="space-y-1 border-l border-[#E5DFD5] pl-2.5">
                    <span className="text-[10px] font-bold uppercase text-[#1A3B2B] block">
                      Requested Change
                    </span>
                    <div className="font-semibold">{selectedAmendment.requestedDate}</div>
                    <div className="font-mono font-semibold">
                      {selectedAmendment.requestedStartTime}–{selectedAmendment.requestedEndTime}
                    </div>
                    <div className="font-semibold">{selectedAmendment.requestedAttendees} guests</div>
                    <div className="font-bold text-[#1A3B2B]">
                      Revised ₹{selectedAmendment.revisedEstimatedTotal.toLocaleString('en-IN')} (
                      {selectedAmendment.priceDifference >= 0 ? '+' : ''}₹
                      {selectedAmendment.priceDifference.toLocaleString('en-IN')})
                    </div>
                  </div>
                </div>

                {(selectedAmendment.requestedRoomLayout ||
                  selectedAmendment.feeLineItems.length > 0) && (
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase text-[#8A8275] block">
                      Requested Setup &amp; Equipment
                    </span>
                    {selectedAmendment.requestedRoomLayout && (
                      <div>Layout: {selectedAmendment.requestedRoomLayout}</div>
                    )}
                    {selectedAmendment.feeLineItems.map((item, idx) => (
                      <div key={idx} className="text-[#47433E]">
                        • {item.label} (₹{item.amount.toLocaleString('en-IN')})
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <span className="text-[11px] font-bold uppercase text-[#8A8275] block">
                    Requester Reason
                  </span>
                  <p className="p-2 rounded bg-[#FBF9F5] border border-[#E5DFD5] text-[#47433E] mt-1">
                    {selectedAmendment.reason}
                  </p>
                </div>

                {selectedAmendment.decisionNotes && (
                  <div>
                    <span className="text-[11px] font-bold uppercase text-[#8A8275] block">
                      Staff Decision Notes
                    </span>
                    <p className="p-2 rounded bg-[#FBF9F5] border border-[#E5DFD5] text-[#1C1917] mt-1">
                      {selectedAmendment.decisionNotes}
                    </p>
                  </div>
                )}

                {selectedAmendment.status === 'PENDING' && (
                  <div className="border-t border-[#E5DFD5] pt-3 space-y-2.5">
                    <textarea
                      rows={2}
                      value={amendmentDecisionNotes}
                      onChange={(e) => setAmendmentDecisionNotes(e.target.value)}
                      placeholder="Optional staff notes for this amendment decision..."
                      className="w-full px-2.5 py-1.5 rounded border border-[#E5DFD5] bg-[#FBF9F5] text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={amendmentActionLoading}
                        onClick={() => handleAmendmentDecision('approve')}
                        className="text-xs gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve &amp; Apply</span>
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={amendmentActionLoading}
                        onClick={() => handleAmendmentDecision('reject')}
                        className="text-xs gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Decline</span>
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="civic-card p-8 bg-white border border-[#E5DFD5] text-center space-y-2">
                <SlidersHorizontal className="w-8 h-8 text-[#8A8275] mx-auto" />
                <h4 className="text-sm font-bold text-[#1C1917]">No Amendment Selected</h4>
                <p className="text-xs text-[#615B52]">
                  Select an amendment request to compare original vs. requested details, review the revised price, and approve or decline.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : statusFilter === 'CANCELLATIONS' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="text-xs text-[#615B52]">
              Showing <strong>{filteredCancellations.length}</strong> cancellation request
              {filteredCancellations.length === 1 ? '' : 's'}
            </span>
            <Link
              href="/admin/settings"
              className="text-xs font-semibold text-[#1A3B2B] hover:underline flex items-center gap-1"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Configure Cancellation Rules</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 civic-card bg-white border border-[#E5DFD5] overflow-hidden divide-y divide-[#E5DFD5]">
              {filteredCancellations.length === 0 ? (
                <div className="p-10 text-center text-xs text-[#615B52]">
                  No cancellation requests match your filters.
                </div>
              ) : (
                filteredCancellations.map((cr) => {
                  const isSel = selectedCancellation?.id === cr.id;
                  return (
                    <button
                      key={cr.id}
                      type="button"
                      onClick={() => {
                        setSelectedCancellation(cr);
                        setCancellationActionError(null);
                      }}
                      className={`w-full text-left p-4 hover:bg-[#FBF9F5] transition-colors space-y-1.5 ${
                        isSel ? 'bg-[#FBF9F5] border-l-4 border-l-[#C85A32]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#1C1917]">
                            {cr.requestReference}
                          </span>
                          <span className="text-xs text-[#615B52]">for {cr.bookingReference}</span>
                          <Badge
                            variant={
                              cr.status === 'APPROVED'
                                ? 'danger'
                                : cr.status === 'REJECTED'
                                ? 'warning'
                                : 'neutral'
                            }
                            className="text-[10px]"
                          >
                            {cr.status}
                          </Badge>
                        </div>
                        <span className="text-[11px] text-[#8A8275]">
                          {formatDateInAppTz(cr.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-[#1C1917]">
                        {cr.hallName} &bull; {cr.requesterName}
                      </p>
                      <p className="text-xs text-[#615B52] line-clamp-2">{cr.reason}</p>
                    </button>
                  );
                })
              )}
            </div>

            <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4 h-fit">
              {!selectedCancellation ? (
                <p className="text-xs text-[#615B52] text-center py-6">
                  Select a cancellation request to review.
                </p>
              ) : (
                <>
                  <div className="border-b border-[#E5DFD5] pb-3">
                    <span className="font-mono text-xs font-bold text-[#C85A32]">
                      {selectedCancellation.requestReference}
                    </span>
                    <h4 className="text-base font-bold text-[#1C1917]">
                      Booking {selectedCancellation.bookingReference}
                    </h4>
                    <p className="text-xs text-[#615B52]">{selectedCancellation.hallName}</p>
                  </div>

                  <div className="p-3 rounded bg-[#FBF9F5] border border-[#E5DFD5] text-xs space-y-1.5">
                    <p>
                      <strong>Customer:</strong> {selectedCancellation.requesterName} (
                      {selectedCancellation.requesterEmail})
                    </p>
                    <p>
                      <strong>Notice Rule ({selectedCancellation.cancellationWindowHours}h):</strong>{' '}
                      <span
                        className={
                          selectedCancellation.withinCancellationWindow
                            ? 'text-[#1A3B2B] font-semibold'
                            : 'text-[#B42318] font-semibold'
                        }
                      >
                        {selectedCancellation.withinCancellationWindow
                          ? 'Within cancellation window'
                          : 'Late request (inside notice window)'}
                      </span>
                    </p>
                    <p>
                      <strong>Reason:</strong> {selectedCancellation.reason}
                    </p>
                  </div>

                  {cancellationActionError && (
                    <div className="p-2.5 rounded bg-[#FEF3F2] border border-[#FECDCA] text-xs text-[#B42318]">
                      {cancellationActionError}
                    </div>
                  )}

                  {selectedCancellation.status === 'PENDING' ? (
                    <div className="space-y-3">
                      <textarea
                        rows={2}
                        value={cancellationDecisionNotes}
                        onChange={(e) => setCancellationDecisionNotes(e.target.value)}
                        placeholder="Decision notes (e.g., slot released, refund policy applied)..."
                        className="w-full p-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <Button
                          type="button"
                          variant="destructive"
                          disabled={cancellationActionLoading}
                          onClick={() => handleCancellationDecision('APPROVED')}
                          className="text-xs h-10"
                        >
                          Approve Cancellation
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={cancellationActionLoading}
                          onClick={() => handleCancellationDecision('REJECTED')}
                          className="text-xs h-10"
                        >
                          Decline Request
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 rounded bg-[#FBF9F5] border border-[#E5DFD5] text-xs space-y-1">
                      <p className="font-bold text-[#1C1917]">
                        Decision: {selectedCancellation.status}
                      </p>
                      {selectedCancellation.decisionNotes && (
                        <p className="text-[#615B52]">{selectedCancellation.decisionNotes}</p>
                      )}
                      {selectedCancellation.decidedBy && (
                        <p className="text-[11px] text-[#8A8275]">
                          By {selectedCancellation.decidedBy}
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      ) : statusFilter === 'HISTORY' ? (
        <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
          <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-3">
            <h3 className="text-sm font-bold text-[#1C1917] flex items-center gap-1.5">
              <History className="w-4 h-4 text-[#1A3B2B]" />
              Booking Status, Reschedule &amp; Cancellation History
            </h3>
            <span className="text-xs text-[#615B52]">{changeHistory.length} recorded changes</span>
          </div>
          {changeHistory.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#615B52]">
              No booking status or change history recorded yet.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
              {changeHistory.slice(0, 50).map((ev) => (
                <div
                  key={ev.id}
                  className="p-3 rounded-md bg-[#FBF9F5] border border-[#E5DFD5] text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-[#E5DFD5] text-[#18283E]">
                      {ev.action}
                    </span>
                    <span className="text-[10px] text-[#8A8275]">
                      {formatDateTimeInAppTz(ev.timestamp)}
                    </span>
                  </div>
                  <p className="font-medium text-[#1C1917]">{ev.summary}</p>
                  <span className="text-[11px] text-[#615B52] block">Actor: {ev.actorEmail}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : statusFilter === 'MULTI' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            <div className="flex items-center justify-between text-xs text-[#615B52] px-1">
              <span>
                Showing <strong>{filteredMultiGroups.length}</strong> multi-hall application
                {filteredMultiGroups.length === 1 ? '' : 's'}
              </span>
            </div>

            {filteredMultiGroups.length === 0 ? (
              <div className="civic-card p-12 bg-white border border-[#E5DFD5] text-center space-y-2">
                <FileText className="w-10 h-10 text-[#1A3B2B] mx-auto" />
                <h4 className="text-base font-bold text-[#1C1917]">No Multi-Hall Applications</h4>
                <p className="text-xs text-[#615B52] max-w-sm mx-auto">
                  No multi-hall group booking requests currently match your filters.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredMultiGroups.map((grp) => {
                  const isSelected = selectedMultiGroup?.id === grp.id;
                  const grpStatus = grp.status || 'PENDING';
                  return (
                    <div
                      key={grp.id}
                      onClick={() => {
                        setSelectedMultiGroup(grp);
                        setMultiActionError(null);
                      }}
                      className={`civic-card p-4 bg-white border cursor-pointer transition-all space-y-2.5 ${
                        isSelected
                          ? 'border-[#1A3B2B] ring-2 ring-[#1A3B2B]/15'
                          : 'border-[#E5DFD5] hover:border-[#1A3B2B]/40'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#1A3B2B] bg-[#EBF3EE] px-2 py-0.5 rounded border border-[#CDE3D5]">
                            {grp.groupReference}
                          </span>
                          <Badge
                            variant={
                              grpStatus === 'APPROVED'
                                ? 'success'
                                : grpStatus === 'REJECTED'
                                ? 'danger'
                                : 'warning'
                            }
                          >
                            {grpStatus}
                          </Badge>
                        </div>
                        <span className="text-xs font-bold text-[#1C1917]">
                          Est. ₹{grp.combinedEstimatedTotal.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-[#1C1917]">{grp.eventName}</h4>
                      <div className="text-xs text-[#615B52] flex flex-wrap gap-x-4 gap-y-1">
                        <span>Applicant: <strong>{grp.requesterName}</strong></span>
                        <span>Halls/Slots: <strong>{grp.items.length}</strong></span>
                        {grp.combinedCapacity ? (
                          <span>Combined Capacity: <strong>{grp.combinedCapacity}</strong></span>
                        ) : null}
                        <span>Attendees: <strong>{grp.expectedAttendees}</strong></span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4 h-fit">
            {selectedMultiGroup ? (
              <>
                <div className="border-b border-[#E5DFD5] pb-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#1A3B2B]">
                      {selectedMultiGroup.groupReference}
                    </span>
                    <Badge
                      variant={
                        selectedMultiGroup.status === 'APPROVED'
                          ? 'success'
                          : selectedMultiGroup.status === 'REJECTED'
                          ? 'danger'
                          : 'warning'
                      }
                    >
                      {selectedMultiGroup.status || 'PENDING'}
                    </Badge>
                  </div>
                  <h3 className="text-base font-bold text-[#1C1917]">
                    {selectedMultiGroup.eventName}
                  </h3>
                  <p className="text-xs text-[#615B52]">
                    {selectedMultiGroup.requesterName} &bull; {selectedMultiGroup.requesterEmail}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-[#FBF9F5] p-3 rounded border border-[#E5DFD5]">
                  <div>
                    <span className="text-[#615B52] block">Combined Capacity</span>
                    <strong>{selectedMultiGroup.combinedCapacity || '—'} guests</strong>
                  </div>
                  <div>
                    <span className="text-[#615B52] block">Combined Est. Total</span>
                    <strong className="text-[#1A3B2B]">
                      ₹{selectedMultiGroup.combinedEstimatedTotal.toLocaleString('en-IN')}
                    </strong>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-[#1C1917] uppercase tracking-wider">
                    Requested Halls ({selectedMultiGroup.items.length})
                  </h4>
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {selectedMultiGroup.items.map((item) => (
                      <div
                        key={item.bookingId}
                        className="p-2.5 rounded border border-[#E5DFD5] bg-[#FBF9F5] text-xs space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#1C1917]">{item.hallName}</span>
                          <Badge
                            variant={
                              item.status === 'APPROVED'
                                ? 'success'
                                : item.status === 'REJECTED'
                                ? 'danger'
                                : 'warning'
                            }
                            className="text-[10px]"
                          >
                            {item.status}
                          </Badge>
                        </div>
                        <div className="text-[11px] text-[#615B52]">
                          {item.bookingDate} &bull; {item.startTime}–{item.endTime} &bull; Ref:{' '}
                          <span className="font-mono">{item.referenceNumber}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {multiActionError && (
                  <div className="p-3 rounded bg-[#FEF3F2] border border-[#FECDCA] text-xs text-[#B42318]">
                    {multiActionError}
                  </div>
                )}

                {(selectedMultiGroup.status || 'PENDING') === 'PENDING' && (
                  <div className="space-y-2.5 pt-2 border-t border-[#E5DFD5]">
                    <textarea
                      rows={2}
                      value={multiDecisionNotes}
                      onChange={(e) => setMultiDecisionNotes(e.target.value)}
                      placeholder="Optional decision notes for this multi-hall group..."
                      className="w-full px-2.5 py-1.5 rounded border border-[#E5DFD5] bg-[#FBF9F5] text-xs"
                    />
                    <div className="flex flex-col gap-2">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        isLoading={multiActionLoading}
                        onClick={() => handleMultiGroupDecision('approve')}
                        className="w-full gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve All Halls Atomically</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        isLoading={multiActionLoading}
                        onClick={() => handleMultiGroupDecision('reject')}
                        className="w-full gap-1.5 text-[#B42318] border-[#FECDCA] hover:bg-[#FEF3F2]"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Decline Group</span>
                      </Button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="py-10 text-center text-xs text-[#615B52]">
                Select a multi-hall application to review all requested halls and approve atomically.
              </div>
            )}
          </div>
        </div>
      ) : statusFilter === 'RECURRING' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            <div className="flex items-center justify-between text-xs text-[#615B52] px-1">
              <span>
                Showing <strong>{filteredRecurringSeries.length}</strong> recurring schedule
                {filteredRecurringSeries.length === 1 ? '' : 's'}
              </span>
            </div>

            {filteredRecurringSeries.length === 0 ? (
              <div className="civic-card p-12 bg-white border border-[#E5DFD5] text-center space-y-2">
                <Repeat className="w-10 h-10 text-[#1A3B2B] mx-auto" />
                <h4 className="text-base font-bold text-[#1C1917]">No Recurring Schedules</h4>
                <p className="text-xs text-[#615B52] max-w-sm mx-auto">
                  No recurring booking series currently match your filters.
                </p>
              </div>
            ) : (
              <div className="civic-card bg-white border border-[#E5DFD5] overflow-hidden divide-y divide-[#E5DFD5]">
                {filteredRecurringSeries.map((series) => {
                  const isSelected = selectedSeries?.id === series.id;
                  const pendingInSeries = series.items.filter(
                    (it) => (it.status || 'PENDING') === 'PENDING'
                  ).length;
                  const approvedInSeries = series.items.filter(
                    (it) => it.status === 'APPROVED'
                  ).length;

                  return (
                    <button
                      key={series.id}
                      type="button"
                      onClick={() => {
                        setSelectedSeries(series);
                        setSeriesDecisionNotes('');
                        setSeriesActionError(null);
                        loadSeriesConflicts(series.id);
                      }}
                      className={`w-full text-left p-4 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isSelected
                          ? 'bg-[#EBF3EE]/60 border-l-4 border-l-[#1A3B2B]'
                          : 'hover:bg-[#FBF9F5]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#1A3B2B]">
                            {series.seriesReference}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#EBF3EE] text-[#1A3B2B]">
                            {formatRecurrenceLabel(series.frequency)} &bull; {series.items.length} dates
                          </span>
                          {pendingInSeries > 0 && (
                            <Badge variant="warning" className="text-[10px]">
                              {pendingInSeries} Pending
                            </Badge>
                          )}
                          {approvedInSeries > 0 && (
                            <Badge variant="success" className="text-[10px]">
                              {approvedInSeries} Approved
                            </Badge>
                          )}
                        </div>
                        <h4 className="text-sm font-bold text-[#1C1917]">{series.eventName}</h4>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#615B52]">
                          <span className="font-medium text-[#1C1917]">{series.hallName}</span>
                          <span>•</span>
                          <span>
                            {series.requesterOrg
                              ? `${series.requesterName} (${series.requesterOrg})`
                              : series.requesterName}
                          </span>
                          <span>•</span>
                          <span className="font-mono">
                            {series.startTime} – {series.endTime}
                          </span>
                        </div>
                      </div>

                      <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#CDC5B7] bg-white text-xs font-medium text-[#1C1917] self-start sm:self-auto shrink-0">
                        <Eye className="w-3.5 h-3.5" />
                        <span>{isSelected ? 'Reviewing' : 'Review Dates'}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-4">
            {selectedSeries ? (
              <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4 sticky top-24">
                <div className="border-b border-[#E5DFD5] pb-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#1A3B2B]">
                      {selectedSeries.seriesReference}
                    </span>
                    <button
                      type="button"
                      onClick={() => loadSeriesConflicts(selectedSeries.id)}
                      disabled={seriesConflictsLoading}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1A3B2B] hover:underline"
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${seriesConflictsLoading ? 'animate-spin' : ''}`}
                      />
                      Re-check Conflicts
                    </button>
                  </div>
                  <h3 className="text-base font-bold text-[#1C1917]">{selectedSeries.eventName}</h3>
                  <p className="text-xs text-[#615B52]">
                    {selectedSeries.hallName} &bull; {formatRecurrenceLabel(selectedSeries.frequency)} &bull;{' '}
                    {selectedSeries.startTime}–{selectedSeries.endTime} ({tzLabel})
                  </p>
                  <p className="text-[11px] text-[#615B52]">
                    Requester: <strong>{selectedSeries.requesterName}</strong> ({selectedSeries.requesterEmail})
                  </p>
                </div>

                {seriesActionError && (
                  <div className="p-3 rounded-md bg-[#FEF3F2] border border-[#FECDCA] text-xs text-[#912018]">
                    {seriesActionError}
                  </div>
                )}

                {(() => {
                  const pendingConflicts = seriesConflicts.filter(
                    (c) => c.status === 'PENDING' && !c.isAvailable
                  );
                  const pendingAvailable = seriesConflicts.filter(
                    (c) => c.status === 'PENDING' && c.isAvailable
                  );
                  const totalPending = seriesConflicts.filter((c) => c.status === 'PENDING').length;

                  return (
                    <>
                      {pendingConflicts.length > 0 && (
                        <div className="p-3 rounded-md bg-[#FEF3F2] border border-[#FECDCA] text-xs text-[#912018] space-y-1">
                          <div className="flex items-center gap-1.5 font-bold">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>
                              {pendingConflicts.length} of {totalPending} Pending Date(s) Have Conflicts
                            </span>
                          </div>
                          <p className="text-[11px]">
                            Full-series approval is blocked until conflicts are resolved, or you can approve only the conflict-free dates.
                          </p>
                        </div>
                      )}

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#615B52]">
                            All Requested Dates ({seriesConflicts.length || selectedSeries.items.length})
                          </span>
                          {seriesConflictsLoading && (
                            <span className="text-[11px] text-[#615B52]">Checking...</span>
                          )}
                        </div>

                        <div className="max-h-72 overflow-y-auto divide-y divide-[#E5DFD5] border border-[#E5DFD5] rounded-md bg-[#FBF9F5]">
                          {(seriesConflicts.length > 0
                            ? seriesConflicts
                            : selectedSeries.items.map((it) => ({
                                bookingId: it.bookingId,
                                referenceNumber: it.referenceNumber,
                                occurrenceIndex: it.occurrenceIndex,
                                bookingDate: it.bookingDate,
                                startTime: it.startTime,
                                endTime: it.endTime,
                                status: (it.status || 'PENDING') as Booking['status'],
                                isAvailable: true,
                                conflictMessage: undefined,
                                conflictingBookings: [],
                                conflictingMaintenance: [],
                              }))
                          ).map((item) => {
                            const matchingBooking = bookings.find((b) => b.id === item.bookingId);
                            return (
                              <div key={item.bookingId} className="p-2.5 text-xs space-y-1 bg-white">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-[#1C1917]">
                                    #{item.occurrenceIndex} &bull; {item.bookingDate}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <Badge status={item.status} />
                                    {item.status === 'PENDING' && !seriesConflictsLoading && (
                                      item.isAvailable ? (
                                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#EBF3EE] text-[#1A3B2B]">
                                          Clear
                                        </span>
                                      ) : (
                                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#FEF3F2] text-[#B42318]">
                                          Conflict
                                        </span>
                                      )
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center justify-between text-[11px] text-[#615B52]">
                                  <span className="font-mono">{item.referenceNumber}</span>
                                  <span>
                                    {item.startTime}–{item.endTime}
                                  </span>
                                </div>
                                {!item.isAvailable && item.conflictMessage && (
                                  <p className="text-[11px] text-[#B42318] font-medium">
                                    {item.conflictMessage}
                                  </p>
                                )}
                                {matchingBooking && item.status === 'PENDING' && (
                                  <div className="flex items-center gap-2 pt-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedBooking(matchingBooking);
                                        setDecisionMode('approve');
                                      }}
                                      className="text-[11px] font-semibold text-[#1A3B2B] hover:underline"
                                    >
                                      Approve Date
                                    </button>
                                    <span className="text-[#D8CBB8]">|</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedBooking(matchingBooking);
                                        setDecisionMode('reject');
                                      }}
                                      className="text-[11px] font-semibold text-[#B42318] hover:underline"
                                    >
                                      Decline Date
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {totalPending > 0 && (
                        <div className="border-t border-[#E5DFD5] pt-3 space-y-2.5">
                          <textarea
                            rows={2}
                            value={seriesDecisionNotes}
                            onChange={(e) => setSeriesDecisionNotes(e.target.value)}
                            placeholder="Optional administrative decision notes for this recurring schedule..."
                            className="w-full px-2.5 py-1.5 rounded border border-[#E5DFD5] bg-[#FBF9F5] text-xs"
                          />
                          <div className="space-y-2">
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              disabled={
                                seriesActionLoading ||
                                seriesConflictsLoading ||
                                pendingConflicts.length > 0
                              }
                              onClick={() => handleApproveSeries(false)}
                              className="w-full text-xs gap-1.5"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {seriesActionLoading
                                  ? 'Processing...'
                                  : `Approve All ${totalPending} Pending Date(s)`}
                              </span>
                            </Button>

                            {pendingConflicts.length > 0 && pendingAvailable.length > 0 && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={seriesActionLoading || seriesConflictsLoading}
                                onClick={() => handleApproveSeries(true)}
                                className="w-full text-xs text-[#1A3B2B] border-[#1A3B2B]"
                              >
                                Approve {pendingAvailable.length} Available Date(s) &amp; Skip{' '}
                                {pendingConflicts.length} Conflict(s)
                              </Button>
                            )}

                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              disabled={seriesActionLoading || seriesConflictsLoading}
                              onClick={handleRejectSeries}
                              className="w-full text-xs gap-1.5"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Decline All {totalPending} Pending Date(s)</span>
                            </Button>
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            ) : (
              <div className="civic-card p-8 bg-white border border-[#E5DFD5] text-center space-y-2">
                <Repeat className="w-8 h-8 text-[#8A8275] mx-auto" />
                <h4 className="text-sm font-bold text-[#1C1917]">No Series Selected</h4>
                <p className="text-xs text-[#615B52]">
                  Select any recurring schedule from the list to view all requested dates and check each date for scheduling conflicts before approval.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between text-xs text-[#615B52] px-1">
            <span>
              Showing <strong>{paginatedBookings.length}</strong> of{' '}
              <strong>{filteredBookings.length}</strong> matching requests
            </span>
            <span>
              Page {safePage} of {totalPages}
            </span>
          </div>

          {paginatedBookings.length === 0 ? (
            <div className="civic-card p-12 bg-white border border-[#E5DFD5] text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-[#1A3B2B] mx-auto" />
              <h4 className="text-base font-bold text-[#1C1917]">No Matching Requests</h4>
              <p className="text-xs text-[#615B52] max-w-sm mx-auto">
                No requests currently match the selected filters.
              </p>
            </div>
          ) : (
            <div className="civic-card bg-white border border-[#E5DFD5] overflow-hidden divide-y divide-[#E5DFD5]">
              {paginatedBookings.map((b) => {
                const isSelected = selectedBooking?.id === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBooking(b)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-[#EBF3EE]/60 border-l-4 border-l-[#1A3B2B]'
                        : 'hover:bg-[#FBF9F5]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#1A3B2B]">
                          {b.referenceNumber}
                        </span>
                        <Badge status={b.status} />
                      </div>
                      <h4 className="text-sm font-bold text-[#1C1917]">{b.eventName}</h4>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#615B52]">
                        <span className="font-medium text-[#1C1917]">{b.hallName}</span>
                        <span>•</span>
                        <span>{formatDateInAppTz(b.startTime)}</span>
                        <span>•</span>
                        <span className="font-mono">
                          {formatTimeInAppTz(b.startTime)} – {formatTimeInAppTz(b.endTime)}
                        </span>
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#CDC5B7] bg-white text-xs font-medium text-[#1C1917] self-start sm:self-auto shrink-0">
                      <Eye className="w-3.5 h-3.5" />
                      <span>{isSelected ? 'Selected' : 'Inspect'}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs">
              <Button
                variant="outline"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="gap-1 text-xs"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Previous
              </Button>
              <span className="text-[#615B52]">
                Page {safePage} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="gap-1 text-xs"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          )}
        </div>

        <div className="space-y-4">
          {selectedBooking ? (
            <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-5 sticky top-24">
              <div className="border-b border-[#E5DFD5] pb-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#1A3B2B]">
                    {selectedBooking.referenceNumber}
                  </span>
                  <Badge status={selectedBooking.status} />
                </div>
                <h3 className="text-base font-bold text-[#1C1917]">
                  {selectedBooking.eventName}
                </h3>
                <span className="text-xs text-[#615B52] block">
                  {selectedBooking.hallName}
                </span>
              </div>

              {selectedConflicts.length > 0 && (
                <div className="p-3 rounded-md bg-[#FEF3F2] border border-[#FECDCA] text-xs text-[#912018] space-y-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Schedule Conflict Detected</span>
                  </div>
                  <p className="text-[11px]">
                    Overlaps with approved event <strong>{selectedConflicts[0].referenceNumber}</strong> ({selectedConflicts[0].eventName}). Server approval will be blocked.
                  </p>
                </div>
              )}

              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-[11px] text-[#8A8275] block font-semibold uppercase">
                    Event Type
                  </span>
                  <span className="text-[#1C1917] font-medium">
                    {selectedBooking.eventType}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] text-[#8A8275] block font-semibold uppercase">
                    Requested Date &amp; Time ({tzLabel})
                  </span>
                  <span className="text-[#1C1917] font-semibold block">
                    {formatDateInAppTz(selectedBooking.startTime)}
                  </span>
                  <span className="font-mono text-[#615B52]">
                    {formatTimeInAppTz(selectedBooking.startTime)} – {formatTimeInAppTz(selectedBooking.endTime)}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] text-[#8A8275] block font-semibold uppercase">
                    Expected Attendance
                  </span>
                  <span className="text-[#1C1917] font-medium">
                    {selectedBooking.expectedAttendees} guests
                  </span>
                </div>

                <div>
                  <span className="text-[11px] text-[#8A8275] block font-semibold uppercase">
                    Requester Contact
                  </span>
                  <div className="text-[#1C1917] space-y-0.5">
                    <div className="font-semibold">{selectedBooking.requesterName}</div>
                    <div className="text-[#615B52] font-mono">{selectedBooking.requesterEmail}</div>
                    <div className="text-[#615B52]">{selectedBooking.requesterPhone}</div>
                    {selectedBooking.requesterOrg && (
                      <div className="text-[#8A8275]">Org: {selectedBooking.requesterOrg}</div>
                    )}
                  </div>
                </div>

                {selectedBooking.specialRequests && (
                  <div>
                    <span className="text-[11px] text-[#8A8275] block font-semibold uppercase">
                      Special Equipment / Requests
                    </span>
                    <p className="p-2 rounded bg-[#FBF9F5] border border-[#E5DFD5] text-[#615B52] italic mt-1">
                      &ldquo;{selectedBooking.specialRequests}&rdquo;
                    </p>
                  </div>
                )}

                {selectedBooking.accessibilityRequest && (
                  <div>
                    <span className="text-[11px] text-[#1A3B2B] block font-semibold uppercase">
                      Private Accessibility Accommodation Request
                    </span>
                    <p className="p-2.5 rounded bg-[#EBF3EE]/60 border border-[#CDE3D5] text-[#1C1917] mt-1">
                      {selectedBooking.accessibilityRequest}
                    </p>
                  </div>
                )}

                {selectedBooking.decisionNotes && (
                  <div>
                    <span className="text-[11px] text-[#8A8275] block font-semibold uppercase">
                      Decision Notes
                    </span>
                    <p className="p-2 rounded bg-[#FBF9F5] border border-[#E5DFD5] text-[#1C1917] mt-1">
                      {selectedBooking.decisionNotes}
                    </p>
                  </div>
                )}

                {selectedDocs.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-[11px] text-[#8A8275] block font-semibold uppercase">
                      Supporting Documents ({selectedDocs.length})
                    </span>
                    {docVerifyError && (
                      <div className="p-2 rounded bg-[#FEF3F2] border border-[#FECDCA] text-[11px] text-[#B42318]">
                        {docVerifyError}
                      </div>
                    )}
                    <ul className="space-y-2">
                      {selectedDocs.map((doc) => {
                        const vStatus = doc.verificationStatus || 'PENDING_REVIEW';
                        return (
                          <li
                            key={doc.id}
                            className="p-2.5 rounded bg-[#FBF9F5] border border-[#E5DFD5] space-y-2 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <a
                                href={`/api/bookings/documents?bookingId=${encodeURIComponent(selectedBooking.id)}&path=${encodeURIComponent(doc.path)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="truncate flex items-center gap-1.5 text-[#1A3B2B] font-semibold hover:underline"
                              >
                                <FileText className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{doc.name}</span>
                              </a>
                              <Badge
                                variant={
                                  vStatus === 'VERIFIED'
                                    ? 'success'
                                    : vStatus === 'REJECTED_REPLACEMENT_REQUIRED'
                                    ? 'danger'
                                    : 'warning'
                                }
                                className="text-[10px] shrink-0"
                              >
                                {vStatus === 'VERIFIED'
                                  ? 'Verified'
                                  : vStatus === 'REJECTED_REPLACEMENT_REQUIRED'
                                  ? 'Replacement Required'
                                  : 'Pending Review'}
                              </Badge>
                            </div>
                            {doc.requirementLabel && (
                              <div className="text-[11px] text-[#615B52]">
                                Type: <strong>{doc.requirementLabel}</strong>
                              </div>
                            )}
                            {doc.rejectionReason && (
                              <div className="text-[11px] text-[#B42318]">
                                Reason: {doc.rejectionReason}
                              </div>
                            )}
                            <div className="flex flex-wrap items-center gap-1.5">
                              <input
                                type="text"
                                value={docRejectReasons[doc.id] || ''}
                                onChange={(e) =>
                                  setDocRejectReasons((prev) => ({
                                    ...prev,
                                    [doc.id]: e.target.value,
                                  }))
                                }
                                placeholder="Reason if rejecting..."
                                className="flex-1 min-w-[140px] h-7 px-2 rounded border border-[#E5DFD5] bg-white text-[11px]"
                              />
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                isLoading={docVerifyLoadingId === doc.id}
                                onClick={() =>
                                  handleVerifyDocument(selectedBooking.id, doc.id, 'VERIFIED')
                                }
                                className="h-7 px-2 text-[11px] text-[#1A3B2B] border-[#CDE3D5]"
                              >
                                Approve Doc
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                isLoading={docVerifyLoadingId === doc.id}
                                onClick={() =>
                                  handleVerifyDocument(
                                    selectedBooking.id,
                                    doc.id,
                                    'REJECTED_REPLACEMENT_REQUIRED'
                                  )
                                }
                                className="h-7 px-2 text-[11px] text-[#B42318] border-[#FECDCA]"
                              >
                                Request Replacement
                              </Button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>

              <div className="border-t border-[#E5DFD5] pt-4 space-y-3">
                <span className="text-[11px] font-bold text-[#8A8275] uppercase tracking-wider block">
                  Administrative Action
                </span>

                {workflowState && (
                  <ApprovalProgressTimeline progress={workflowState.progress} />
                )}

                {workflowError && (
                  <div className="p-2.5 rounded bg-[#FEF3F2] border border-[#FECDCA] text-xs text-[#B42318]">
                    {workflowError}
                  </div>
                )}

                {selectedBooking.status === 'PENDING' &&
                workflowState &&
                workflowState.progress.totalStages > 1 ? (
                  <div className="space-y-2 p-3 rounded-lg bg-[#FBF9F5] border border-[#E5DFD5]">
                    <div className="text-xs font-semibold text-[#1C1917]">
                      Stage {workflowState.progress.currentStageOrder}:{' '}
                      {workflowState.currentStage?.name || 'Review'}
                    </div>
                    {workflowState.canCurrentUserReview ? (
                      <>
                        <textarea
                          rows={2}
                          value={workflowNotes}
                          onChange={(e) => setWorkflowNotes(e.target.value)}
                          placeholder="Add stage review decision notes..."
                          className="w-full px-2.5 py-1.5 rounded border border-[#E5DFD5] bg-white text-xs"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            isLoading={workflowLoading}
                            onClick={() => handleStageReview('APPROVED')}
                            className="text-xs gap-1.5"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve Stage</span>
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            isLoading={workflowLoading}
                            onClick={() => handleStageReview('REJECTED')}
                            className="text-xs gap-1.5"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Decline</span>
                          </Button>
                        </div>
                      </>
                    ) : (
                      <p className="text-[11px] text-[#92400E]">
                        This stage is assigned to another authorized reviewer.
                      </p>
                    )}
                  </div>
                ) : selectedBooking.status === 'PENDING' ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setDecisionMode('approve')}
                        className="text-xs gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => setDecisionMode('reject')}
                        className="text-xs gap-1.5"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Decline</span>
                      </Button>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDecisionMode('request_changes')}
                      className="w-full text-xs text-[#C85A32] border-[#F1CEBF] hover:bg-[#FAEEE8]"
                    >
                      Request Changes &amp; Notify Visitor
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={resendState.status === 'loading'}
                      onClick={() => handleResendEmail(selectedBooking.id)}
                      className="w-full text-xs gap-1.5"
                    >
                      {resendState.status === 'loading' ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Sending Receipt Email...</span>
                        </>
                      ) : (
                        <>
                          <Mail className="w-3.5 h-3.5" />
                          <span>Resend Confirmation Receipt</span>
                        </>
                      )}
                    </Button>
                    {resendState.status === 'success' && resendState.message && (
                      <p className="text-[11px] text-[#1A3B2B] font-medium">
                        {resendState.message}
                      </p>
                    )}
                    {resendState.status === 'error' && resendState.message && (
                      <p className="text-[11px] text-[#B42318] font-medium">
                        {resendState.message}
                      </p>
                    )}
                  </div>
                ) : selectedBooking.status === 'APPROVED' ? (
                  <div className="space-y-2">
                    <div className="p-2.5 rounded bg-[#EBF3EE] text-[#1A3B2B] text-xs font-medium flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>This booking is confirmed on the calendar.</span>
                    </div>

                    <div className="p-2.5 rounded border border-[#E5DFD5] bg-[#FBF9F5] space-y-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={resendState.status === 'loading'}
                        onClick={() => handleResendEmail(selectedBooking.id)}
                        className="w-full text-xs gap-1.5"
                      >
                        {resendState.status === 'loading' ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Sending Receipt Email...</span>
                          </>
                        ) : (
                          <>
                            <Mail className="w-3.5 h-3.5" />
                            <span>Resend Receipt Email</span>
                          </>
                        )}
                      </Button>
                      <a
                        href={`/api/bookings/${encodeURIComponent(selectedBooking.id)}/receipt?format=pdf`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-center text-[11px] font-semibold text-[#1A3B2B] hover:underline pt-0.5"
                      >
                        Download PDF Receipt
                      </a>
                      {resendState.status === 'success' && resendState.message && (
                        <p className="text-[11px] text-[#1A3B2B] font-medium">
                          {resendState.message}
                        </p>
                      )}
                      {resendState.status === 'error' && resendState.message && (
                        <p className="text-[11px] text-[#B42318] font-medium">
                          {resendState.message}
                        </p>
                      )}
                    </div>

                    {selectedPayment && (
                      <div className="p-2.5 rounded border border-[#E5DFD5] bg-[#FBF9F5] space-y-2 text-[11px]">
                        <div className="flex items-center justify-between font-bold text-[#1C1917]">
                          <span>Payment ({selectedPayment.paymentStatus})</span>
                          <span>₹{selectedPayment.amountPaid.toLocaleString('en-IN')} / ₹{selectedPayment.totalAmount.toLocaleString('en-IN')}</span>
                        </div>
                        <div className="text-[#615B52]">
                          Balance: ₹{selectedPayment.balanceDue.toLocaleString('en-IN')} • Refunded: ₹{selectedPayment.refundedAmount.toLocaleString('en-IN')}
                        </div>
                        {selectedPayment.amountPaid - selectedPayment.refundedAmount > 0 && (
                          <div className="space-y-1.5 pt-1 border-t border-[#E5DFD5]">
                            <input
                              type="number"
                              min={1}
                              max={selectedPayment.amountPaid - selectedPayment.refundedAmount}
                              value={refundAmount}
                              onChange={(e) => setRefundAmount(e.target.value)}
                              placeholder={`Refund ₹ (max ${selectedPayment.amountPaid - selectedPayment.refundedAmount})`}
                              className="w-full px-2 py-1 rounded border border-[#E5DFD5] bg-white text-[11px]"
                            />
                            <input
                              type="text"
                              value={refundReason}
                              onChange={(e) => setRefundReason(e.target.value)}
                              placeholder="Refund reason (optional)"
                              className="w-full px-2 py-1 rounded border border-[#E5DFD5] bg-white text-[11px]"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={refundState.status === 'loading'}
                              onClick={() => handleIssueRefund(selectedBooking.id)}
                              className="w-full text-[11px] text-[#B42318] border-[#FECDCA] hover:bg-[#FEF3F2]"
                            >
                              {refundState.status === 'loading' ? 'Processing Refund...' : 'Issue Stripe Refund'}
                            </Button>
                            {refundState.status === 'success' && refundState.message && (
                              <p className="text-[#1A3B2B] font-medium">{refundState.message}</p>
                            )}
                            {refundState.status === 'error' && refundState.message && (
                              <p className="text-[#B42318] font-medium">{refundState.message}</p>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDecisionMode('confirm_cancel')}
                      className="w-full text-xs text-[#B42318] border-[#FECDCA] hover:bg-[#FEF3F2]"
                    >
                      Confirm Cancellation &amp; Release Slot
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDecisionMode('reject')}
                      className="w-full text-xs text-[#B42318] hover:bg-[#FEF3F2]"
                    >
                      Revoke / Reject Booking
                    </Button>
                  </div>
                ) : selectedBooking.status === 'CANCELLED' ? (
                  <div className="p-2.5 rounded bg-[#F5F2EB] text-[#615B52] text-xs font-medium">
                    Cancelled by requester. No administrative action permitted.
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="p-2.5 rounded bg-[#FEF3F2] text-[#B42318] text-xs font-medium flex items-center gap-2">
                      <XCircle className="w-4 h-4 shrink-0" />
                      <span>This request was declined.</span>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDecisionMode('approve')}
                      className="w-full text-xs text-[#1A3B2B] hover:bg-[#EBF3EE]"
                    >
                      Re-evaluate &amp; Approve
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="civic-card p-8 bg-white border border-[#E5DFD5] text-center space-y-2">
              <FileText className="w-8 h-8 text-[#8A8275] mx-auto" />
              <h4 className="text-sm font-bold text-[#1C1917]">No Request Selected</h4>
              <p className="text-xs text-[#615B52]">
                Select any booking request from the queue to inspect attendee details, review setup notes, and issue approval decisions.
              </p>
            </div>
          )}
        </div>
      </div>
      )}

      <DecisionModal
        booking={selectedBooking}
        mode={decisionMode}
        onClose={() => setDecisionMode(null)}
        onSuccess={handleDecisionSuccess}
      />
    </div>
  );
}
