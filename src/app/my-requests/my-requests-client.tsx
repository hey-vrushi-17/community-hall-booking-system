'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FileText,
  User,
  LogOut,
  ShieldCheck,
  XCircle,
  Save,
  Download,
  Trash2,
  Lock,
  Heart,
  MapPin,
  ArrowRight,
  Edit3,
  BellRing,
  SlidersHorizontal,
  Printer,
  Calendar,
} from 'lucide-react';
import { BookingAmendmentPanel } from '@/components/halls/booking-amendment-panel';
import { DepositTrackingCard } from '@/components/halls/deposit-tracking-card';
import { ClosureRebookingBanner } from '@/components/halls/closure-rebooking-banner';
import { VenueAccessCard } from '@/components/halls/venue-access-card';
import { CalendarExportButtons } from '@/components/halls/calendar-export-buttons';
import { BookingPassCard } from '@/components/halls/booking-pass-card';
import { EventPlanningWorkspace } from '@/components/halls/event-planning-workspace';
import { ApprovalProgressTimeline } from '@/components/halls/approval-progress-timeline';
import {
  Booking,
  BookingAmendment,
  BookingApprovalProgress,
  BookingCancellationRequest,
  BookingPaymentRecord,
  DamageReport,
  Hall,
  MultiBookingGroup,
  UploadedBookingDocument,
  WaitlistEntry,
} from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Modal } from '@/components/ui/modal';
import { CitizenAuthCard } from '@/components/auth/citizen-auth-card';
import { WelcomeOverlay } from '@/components/auth/welcome-animation';
import { createClient } from '@/lib/supabase/client';
import { DatabaseBookingRow, mapBookingFromDb } from '@/lib/supabase/types';
import { formatDateInAppTz, formatTimeInAppTz, getTimezoneLabel } from '@/lib/utils/timezone';
import { useLanguage } from '@/lib/i18n/language-context';
import { STATUS_NOTICES } from '@/lib/i18n/notices';

interface UserProfileState {
  fullName: string;
  phone: string;
  organization: string;
}

export function MyRequestsClient() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = React.useState<{ id: string; email: string } | null>(null);
  const [profile, setProfile] = React.useState<UserProfileState>({
    fullName: '',
    phone: '',
    organization: '',
  });
  const supabase = React.useMemo(() => createClient(), []);
  const [bookings, setBookings] = React.useState<Booking[]>([]);
  const [paymentsByBooking, setPaymentsByBooking] = React.useState<Record<string, BookingPaymentRecord>>({});
  const [payingKey, setPayingKey] = React.useState<string | null>(null);
  const [favoriteHalls, setFavoriteHalls] = React.useState<Hall[]>([]);
  const [damageReports, setDamageReports] = React.useState<DamageReport[]>([]);
  const [waitlistEntries, setWaitlistEntries] = React.useState<WaitlistEntry[]>([]);
  const [leavingWaitlistId, setLeavingWaitlistId] = React.useState<string | null>(null);
  const [disputeTarget, setDisputeTarget] = React.useState<DamageReport | null>(null);
  const [disputeReason, setDisputeReason] = React.useState('');
  const [disputeSubmitting, setDisputeSubmitting] = React.useState(false);
  const [disputeError, setDisputeError] = React.useState<string | null>(null);
  const [removingFavId, setRemovingFavId] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(Boolean(supabase));
  const [authError, setAuthError] = React.useState<string | null>(null);

  // Profile saving
  const [isSavingProfile, setIsSavingProfile] = React.useState(false);
  const [profileFeedback, setProfileFeedback] = React.useState<string | null>(null);

  // Cancellation modal state
  const [cancelTarget, setCancelTarget] = React.useState<Booking | null>(null);
  const [cancelReason, setCancelReason] = React.useState('');
  const [isCancelling, setIsCancelling] = React.useState(false);
  const [cancelError, setCancelError] = React.useState<string | null>(null);
  const [modTarget, setModTarget] = React.useState<{
    booking: Booking;
    type: 'CHANGE' | 'CANCELLATION';
  } | null>(null);
  const [modReason, setModReason] = React.useState('');
  const [modChanges, setModChanges] = React.useState('');
  const [modSubmitting, setModSubmitting] = React.useState(false);
  const [modError, setModError] = React.useState<string | null>(null);
  const [actionBanner, setActionBanner] = React.useState<string | null>(null);
  const [amendTarget, setAmendTarget] = React.useState<Booking | null>(null);
  const [cancellationRequests, setCancellationRequests] = React.useState<
    BookingCancellationRequest[]
  >([]);
  const [cancellationWindowHours, setCancellationWindowHours] = React.useState<number>(48);
  const [amendments, setAmendments] = React.useState<BookingAmendment[]>([]);
  const [multiGroups, setMultiGroups] = React.useState<MultiBookingGroup[]>([]);
  const [bookingDocsMap, setBookingDocsMap] = React.useState<
    Record<string, UploadedBookingDocument[]>
  >({});
  const [workflowProgressMap, setWorkflowProgressMap] = React.useState<
    Record<string, BookingApprovalProgress>
  >({});
  const [replacingDocKey, setReplacingDocKey] = React.useState<string | null>(null);
  const [digitalDocuments, setDigitalDocuments] = React.useState<
    Array<{
      id: string;
      bookingId: string;
      referenceNumber: string;
      hallName: string;
      documentType: string;
      title: string;
      status: string;
      issuedAt: string;
      downloadUrl: string;
      printableUrl?: string;
    }>
  >([]);
  const [refundBookingTarget, setRefundBookingTarget] = React.useState<Booking | null>(null);
  const [refundRequestReason, setRefundRequestReason] = React.useState('');
  const [refundSubmitting, setRefundSubmitting] = React.useState(false);
  const [refundRequestError, setRefundRequestError] = React.useState<string | null>(null);
  const [nowMs, setNowMs] = React.useState<number>(0);
  const [showWelcome, setShowWelcome] = React.useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('welcome') === '1';
  });

  React.useEffect(() => {
    if (!showWelcome || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('welcome') === '1') {
      params.delete('welcome');
      const qs = params.toString();
      const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
      window.history.replaceState(null, '', nextUrl);
    }
  }, [showWelcome]);

  const tzLabel = getTimezoneLabel();
  const { lang } = useLanguage();

  const refreshUserAndBookings = React.useCallback(async () => {
    if (!supabase) return;
    setAuthError(null);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setCurrentUser(null);
      setBookings([]);
      setFavoriteHalls([]);
      setWaitlistEntries([]);
      return;
    }

    setCurrentUser({ id: user.id, email: user.email || '' });

    const [
      { data: profileRow },
      { data: bookingRows, error: bookingError },
      favRes,
      dmgRes,
      waitlistRes,
      cancelReqRes,
      amendRes,
      docHistoryRes,
      multiRes,
    ] = await Promise.all([
      supabase.from('profiles').select('full_name, phone, organization').eq('id', user.id).maybeSingle(),
      supabase
        .from('bookings')
        .select('*, halls(name)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
      fetch('/api/favorites', { cache: 'no-store' }).catch(() => null),
      fetch('/api/damage-reports', { cache: 'no-store' }).catch(() => null),
      fetch('/api/waitlist?userOnly=true', { cache: 'no-store' }).catch(() => null),
      fetch('/api/bookings/cancellations', { cache: 'no-store' }).catch(() => null),
      fetch('/api/bookings/amendments', { cache: 'no-store' }).catch(() => null),
      fetch('/api/bookings/documents/history', { cache: 'no-store' }).catch(() => null),
      fetch('/api/multi-bookings?mine=1', { cache: 'no-store' }).catch(() => null),
    ]);

    if (multiRes && multiRes.ok) {
      const multiData = await multiRes.json().catch(() => null);
      if (Array.isArray(multiData?.groups)) {
        setMultiGroups(multiData.groups);
      }
    }

    if (favRes && favRes.ok) {
      const favData = await favRes.json().catch(() => null);
      if (favData?.halls) {
        setFavoriteHalls(favData.halls);
      }
    }

    if (dmgRes && dmgRes.ok) {
      const dmgData = await dmgRes.json().catch(() => null);
      if (dmgData?.reports) {
        setDamageReports(dmgData.reports);
      }
    }

    if (waitlistRes && waitlistRes.ok) {
      const waitlistData = await waitlistRes.json().catch(() => null);
      if (waitlistData?.entries) {
        setWaitlistEntries(waitlistData.entries);
      }
    }

    if (cancelReqRes && cancelReqRes.ok) {
      const cancelData = await cancelReqRes.json().catch(() => null);
      if (Array.isArray(cancelData?.requests)) {
        setCancellationRequests(cancelData.requests);
      }
      if (typeof cancelData?.cancellationWindowHours === 'number') {
        setCancellationWindowHours(cancelData.cancellationWindowHours);
      }
    }

    if (amendRes && amendRes.ok) {
      const amendData = await amendRes.json().catch(() => null);
      if (Array.isArray(amendData?.amendments)) {
        setAmendments(amendData.amendments);
      }
    }

    if (docHistoryRes && docHistoryRes.ok) {
      const docData = await docHistoryRes.json().catch(() => null);
      if (Array.isArray(docData?.documents)) {
        setDigitalDocuments(docData.documents);
      }
    }

    if (profileRow) {
      setProfile({
        fullName: profileRow.full_name || '',
        phone: profileRow.phone || '',
        organization: profileRow.organization || '',
      });
    }

    if (bookingError) {
      setAuthError(`Failed to load your booking requests: ${bookingError.message}`);
    } else if (bookingRows) {
      const mapped = (bookingRows as unknown as DatabaseBookingRow[]).map((row) => mapBookingFromDb(row));
      setBookings(mapped);
      Promise.all(
        mapped.slice(0, 20).map(async (b) => {
          const res = await fetch(`/api/bookings/documents?bookingId=${encodeURIComponent(b.id)}`, {
            cache: 'no-store',
          }).catch(() => null);
          if (!res || !res.ok) return [b.id, []] as const;
          const data = await res.json().catch(() => null);
          return [b.id, Array.isArray(data?.documents) ? data.documents : []] as const;
        })
      ).then((entries) => {
        setBookingDocsMap(Object.fromEntries(entries));
      });
      Promise.all(
        mapped.slice(0, 20).map(async (b) => {
          const res = await fetch(
            `/api/bookings/${encodeURIComponent(b.id)}/workflow-progress`,
            { cache: 'no-store' }
          ).catch(() => null);
          if (!res || !res.ok) return null;
          const data = await res.json().catch(() => null);
          return data?.progress ? ([b.id, data.progress] as const) : null;
        })
      ).then((entries) => {
        const valid = entries.filter(
          (e): e is readonly [string, BookingApprovalProgress] => Boolean(e)
        );
        setWorkflowProgressMap(Object.fromEntries(valid));
      });
      const approved = mapped.filter((b) => b.status === 'APPROVED');
      if (approved.length > 0) {
        Promise.all(
          approved.map((b) =>
            fetch(`/api/payments?bookingId=${encodeURIComponent(b.id)}`, { cache: 'no-store' })
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => (d?.payment ? ([b.id, d.payment] as const) : null))
              .catch(() => null)
          )
        ).then((entries) => {
          const map: Record<string, BookingPaymentRecord> = {};
          for (const entry of entries) {
            if (entry) map[entry[0]] = entry[1];
          }
          setPaymentsByBooking(map);
        });
      }
    }
  }, [supabase]);

  React.useEffect(() => {
    let active = true;
    const client = supabase;
    if (!client) {
      return;
    }

    async function loadInitialSession() {
      if (!client) return;
      try {
        setNowMs(Date.now());
        await refreshUserAndBookings();
      } catch {
        if (active) setAuthError('Unable to verify session status.');
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadInitialSession();

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange(() => {
      if (active) {
        refreshUserAndBookings();
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase, refreshUserAndBookings]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const paymentParam = params.get('payment');
    const sessionId = params.get('session_id');
    if (paymentParam === 'success' && sessionId) {
      fetch('/api/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data?.confirmed && data?.payment) {
            setPaymentsByBooking((prev) => ({ ...prev, [data.payment.bookingId]: data.payment }));
            setActionBanner(data.message || 'Payment confirmed and receipt sent.');
          } else if (data?.error) {
            setAuthError(data.error);
          }
        })
        .catch(() => setAuthError('Unable to verify payment status with provider.'))
        .finally(() => {
          params.delete('payment');
          params.delete('session_id');
          const clean = params.toString();
          window.history.replaceState(
            null,
            '',
            clean ? `${window.location.pathname}?${clean}` : window.location.pathname
          );
        });
    }
  }, []);

  const handleSubmitDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeTarget || disputeSubmitting) return;
    setDisputeSubmitting(true);
    setDisputeError(null);
    try {
      const res = await fetch(
        `/api/damage-reports/${encodeURIComponent(disputeTarget.id)}/dispute`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ disputeReason }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setDisputeError(data.error || 'Unable to submit dispute.');
        return;
      }
      if (data.report) {
        setDamageReports((prev) => prev.map((r) => (r.id === data.report.id ? data.report : r)));
      }
      setActionBanner(data.message || 'Dispute submitted.');
      setDisputeTarget(null);
      setDisputeReason('');
    } catch {
      setDisputeError('Network error while submitting dispute.');
    } finally {
      setDisputeSubmitting(false);
    }
  };

  const handleStartPayment = async (bookingId: string, payType: 'FULL' | 'DEPOSIT') => {
    setPayingKey(`${bookingId}-${payType}`);
    setAuthError(null);
    try {
      const res = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId, payType }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Unable to start payment session.');
        return;
      }

      if (data.provider === 'razorpay' && data.orderId && data.keyId) {
        const loadRazorpayScript = () =>
          new Promise<boolean>((resolve) => {
            if ((window as unknown as { Razorpay?: unknown }).Razorpay) {
              resolve(true);
              return;
            }
            const script = document.createElement('script');
            script.src = 'https://checkout.razorpay.com/v1/checkout.js';
            script.onload = () => resolve(true);
            script.onerror = () => resolve(false);
            document.body.appendChild(script);
          });

        const loaded = await loadRazorpayScript();
        if (!loaded) {
          setAuthError('Unable to load Razorpay Checkout script. Please check your connection.');
          return;
        }

        const RazorpayCtor = (
          window as unknown as {
            Razorpay: new (opts: Record<string, unknown>) => { open: () => void };
          }
        ).Razorpay;

        const rzp = new RazorpayCtor({
          key: data.keyId,
          amount: data.amount,
          currency: data.currency || 'INR',
          name: 'CivicSpaces Municipal Halls',
          description: `${data.hallName || 'Community Hall'} (${data.bookingReference})`,
          order_id: data.orderId,
          prefill: {
            name: data.customerName || '',
            email: data.customerEmail || '',
          },
          theme: { color: '#1A3B2B' },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            const verifyRes = await fetch('/api/payments/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                provider: 'razorpay',
                bookingId,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData.confirmed) {
              setAuthError(verifyData.error || 'Payment verification failed.');
              return;
            }
            if (verifyData.payment) {
              setPaymentsByBooking((prev) => ({
                ...prev,
                [verifyData.payment.bookingId]: verifyData.payment,
              }));
            }
            setActionBanner(verifyData.message || 'Payment confirmed.');
          },
        });
        rzp.open();
        return;
      }

      if (!data.checkoutUrl) {
        setAuthError(data.error || 'Unable to start payment session.');
        return;
      }
      window.location.assign(data.checkoutUrl);
    } catch {
      setAuthError('Network error while starting payment.');
    } finally {
      setPayingKey(null);
    }
  };

  const handleSubmitRefundRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundBookingTarget || refundSubmitting) return;
    setRefundSubmitting(true);
    setRefundRequestError(null);
    try {
      const res = await fetch('/api/payments/refund-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingId: refundBookingTarget.id,
          reason: refundRequestReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRefundRequestError(data.error || 'Unable to submit refund request.');
        return;
      }
      setActionBanner(data.message);
      setRefundBookingTarget(null);
      setRefundRequestReason('');
    } catch {
      setRefundRequestError('Network error while submitting refund request.');
    } finally {
      setRefundSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
      setCurrentUser(null);
      setBookings([]);
      setFavoriteHalls([]);
      router.refresh();
    }
  };

  const handleRemoveFavorite = async (hallId: string) => {
    setRemovingFavId(hallId);
    try {
      const res = await fetch(`/api/favorites?hallId=${encodeURIComponent(hallId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setFavoriteHalls((prev) => prev.filter((h) => h.id !== hallId));
      }
    } finally {
      setRemovingFavId(null);
    }
  };

  const handleAccountModification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modTarget || !currentUser || modSubmitting) return;
    setModSubmitting(true);
    setModError(null);
    try {
      if (modTarget.type === 'CANCELLATION') {
        const res = await fetch('/api/bookings/cancellations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bookingId: modTarget.booking.id,
            reason: modReason,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setModError(data.error || 'Unable to submit cancellation request.');
          return;
        }
        if (data.request) {
          setCancellationRequests((prev) => [data.request, ...prev]);
        }
        setActionBanner(data.message);
        setModTarget(null);
        setModReason('');
        setModChanges('');
        return;
      }

      const res = await fetch('/api/bookings/visitor-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referenceNumber: modTarget.booking.referenceNumber,
          requesterEmail: modTarget.booking.requesterEmail || currentUser.email,
          requestType: modTarget.type,
          reason: modReason,
          requestedChanges: modChanges,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setModError(data.error || 'Unable to submit request.');
        return;
      }
      setActionBanner(data.message);
      setModTarget(null);
      setModReason('');
      setModChanges('');
    } catch {
      setModError('Network error while submitting request.');
    } finally {
      setModSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !currentUser) return;
    setIsSavingProfile(true);
    setProfileFeedback(null);
    setAuthError(null);

    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: profile.fullName.trim() || null,
        phone: profile.phone.trim() || null,
        organization: profile.organization.trim() || null,
      })
      .eq('id', currentUser.id);

    setIsSavingProfile(false);
    if (error) {
      setAuthError(`Failed to update profile: ${error.message}`);
    } else {
      setProfileFeedback('Contact profile saved.');
      setTimeout(() => setProfileFeedback(null), 4000);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget || isCancelling) return;
    setIsCancelling(true);
    setCancelError(null);

    try {
      const res = await fetch(`/api/bookings/${cancelTarget.id}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason: cancelReason.trim() || 'Cancelled by requester.',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCancelError(data.error || 'Unable to cancel this request.');
        return;
      }

      setBookings((prev) =>
        prev.map((b) => (b.id === cancelTarget.id ? data.booking : b))
      );
      setActionBanner(`Request ${cancelTarget.referenceNumber} has been cancelled.`);
      setCancelTarget(null);
      setCancelReason('');
    } catch {
      setCancelError('Network error while cancelling request.');
    } finally {
      setIsCancelling(false);
    }
  };

  if (isLoading) {
    return (
      <div className="civic-card p-12 bg-white border border-[#E5DFD5] text-center text-xs text-[#615B52]">
        <div className="w-8 h-8 border-2 border-[#1A3B2B] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        Checking authenticated citizen session...
      </div>
    );
  }

  if (currentUser) {
    return (
      <div className="space-y-6">
        {showWelcome && (
          <WelcomeOverlay
            userName={profile.fullName || currentUser.email.split('@')[0]}
            subtitle="Welcome to CivicSpaces! Your bookings and profile are ready."
            durationMs={2200}
            onComplete={() => setShowWelcome(false)}
          />
        )}
        {actionBanner && (
          <Alert variant="success" className="text-xs">
            {actionBanner}
          </Alert>
        )}
        {authError && (
          <Alert variant="error" className="text-xs">
            {authError}
          </Alert>
        )}

        {/* User Profile Bar */}
        <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#EBF3EE] text-[#1A3B2B] flex items-center justify-center font-bold">
                <User className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs text-[#8A8275] block font-semibold uppercase">
                  Authenticated Citizen Account
                </span>
                <span className="text-sm font-bold text-[#1C1917]">
                  {profile.fullName ? `${profile.fullName} (${currentUser.email})` : currentUser.email}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Link href="/request">
                <Button variant="primary" size="sm" className="text-xs">
                  Submit New Request
                </Button>
              </Link>
              <Button
                variant="outline"
                size="sm"
                onClick={handleSignOut}
                className="gap-1.5 text-xs text-[#615B52]"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </Button>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="pt-3 border-t border-[#E5DFD5] grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label htmlFor="profile-name" className="block text-[11px] font-semibold text-[#615B52] mb-1">
                Display Name
              </label>
              <input
                id="profile-name"
                type="text"
                value={profile.fullName}
                onChange={(e) => setProfile((p) => ({ ...p, fullName: e.target.value }))}
                placeholder="Your full name"
                className="w-full text-xs px-2.5 py-1.5 rounded border border-[#E5DFD5] bg-[#FBF9F5]"
              />
            </div>
            <div>
              <label htmlFor="profile-phone" className="block text-[11px] font-semibold text-[#615B52] mb-1">
                Phone
              </label>
              <input
                id="profile-phone"
                type="tel"
                value={profile.phone}
                onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                placeholder="+91 ..."
                className="w-full text-xs px-2.5 py-1.5 rounded border border-[#E5DFD5] bg-[#FBF9F5]"
              />
            </div>
            <div>
              <label htmlFor="profile-org" className="block text-[11px] font-semibold text-[#615B52] mb-1">
                Organization
              </label>
              <input
                id="profile-org"
                type="text"
                value={profile.organization}
                onChange={(e) => setProfile((p) => ({ ...p, organization: e.target.value }))}
                placeholder="Optional group/association"
                className="w-full text-xs px-2.5 py-1.5 rounded border border-[#E5DFD5] bg-[#FBF9F5]"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button type="submit" variant="outline" size="sm" isLoading={isSavingProfile} className="text-xs gap-1.5 w-full sm:w-auto">
                <Save className="w-3.5 h-3.5" />
                Save Profile
              </Button>
              {profileFeedback && <span className="text-[11px] text-[#1A3B2B] font-semibold">{profileFeedback}</span>}
            </div>
          </form>
        </div>

        <div className="bg-[#EBF3EE] border border-[#CDE3D5] rounded-md p-3.5 text-xs text-[#1A3B2B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 shrink-0 text-[#1A3B2B]" />
            <span>
              <strong>Row Level Security Protected:</strong> You are viewing only booking requests linked to your account. You may cancel any request still in <strong>PENDING</strong> status.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a href="/api/privacy/export?download=1">
              <Button type="button" variant="outline" size="sm" className="text-xs gap-1.5 bg-white">
                <Download className="w-3.5 h-3.5" />
                Export Data (JSON)
              </Button>
            </a>
            <Link href="/privacy-center">
              <Button type="button" variant="outline" size="sm" className="text-xs gap-1.5 bg-white">
                <Lock className="w-3.5 h-3.5" />
                Privacy &amp; Consent
              </Button>
            </Link>
            <Link href="/privacy-center#deletion">
              <Button type="button" variant="outline" size="sm" className="text-xs gap-1.5 bg-white text-[#B42318] border-[#FECDCA] hover:bg-[#FEF3F2]">
                <Trash2 className="w-3.5 h-3.5" />
                Delete Data
              </Button>
            </Link>
          </div>
        </div>

        {/* Waitlist Entries Section */}
        {waitlistEntries.length > 0 && (
          <section className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-[#C85A32]" />
                  <span>Waitlist Entries ({waitlistEntries.length})</span>
                </h2>
                <p className="text-xs text-[#615B52]">
                  Slots you are waiting for. When a slot opens, you have 4 hours to submit your booking request.
                </p>
              </div>
              <Link href="/halls">
                <Button variant="outline" size="sm" className="text-xs">
                  Browse Halls
                </Button>
              </Link>
            </div>
            <div className="space-y-2.5">
              {waitlistEntries.map((w) => {
                const statusVariant =
                  w.status === 'NOTIFIED'
                    ? 'success'
                    : w.status === 'WAITING'
                    ? 'warning'
                    : 'default';
                const claimHref = `/request?hallId=${encodeURIComponent(w.hallId)}&date=${encodeURIComponent(
                  w.bookingDate
                )}&startTime=${encodeURIComponent(w.startTime)}&endTime=${encodeURIComponent(w.endTime)}`;

                return (
                  <div
                    key={w.id}
                    className="p-3.5 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#1C1917]">{w.hallName}</span>
                        <Badge variant={statusVariant} className="text-[10px]">
                          {w.status}
                        </Badge>
                      </div>
                      <p className="text-[#47433E]">
                        {w.bookingDate} &bull; {w.startTime} – {w.endTime}
                      </p>
                      {w.status === 'NOTIFIED' && w.expiresAt && (
                        <p className="text-[11px] font-semibold text-[#1A3B2B]">
                          Slot opened! Claim window expires at {new Date(w.expiresAt).toLocaleString()}.
                        </p>
                      )}
                      {w.status === 'EXPIRED' && (
                        <p className="text-[11px] text-[#615B52]">
                          The waitlist response window expired.
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {w.status === 'NOTIFIED' && (
                        <Link href={claimHref}>
                          <Button size="sm" className="text-xs bg-[#1A3B2B] hover:bg-[#132B20] text-white gap-1">
                            Claim Slot
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Button>
                        </Link>
                      )}
                      {(w.status === 'WAITING' || w.status === 'NOTIFIED') && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={leavingWaitlistId === w.id}
                          onClick={async () => {
                            setLeavingWaitlistId(w.id);
                            try {
                              const res = await fetch(`/api/waitlist?id=${encodeURIComponent(w.id)}`, {
                                method: 'DELETE',
                              });
                              if (res.ok) {
                                setWaitlistEntries((prev) =>
                                  prev.map((item) =>
                                    item.id === w.id ? { ...item, status: 'CANCELLED' } : item
                                  )
                                );
                              }
                            } finally {
                              setLeavingWaitlistId(null);
                            }
                          }}
                          className="text-xs text-[#B42318] border-[#FECDCA] hover:bg-[#FEF3F2]"
                        >
                          {leavingWaitlistId === w.id ? 'Leaving...' : 'Leave Waitlist'}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Saved Favorite Halls Section */}
        <section className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
                <Heart className="w-4 h-4 text-[#B42318] fill-[#B42318]" />
                <span>Saved Favorite Halls ({favoriteHalls.length})</span>
              </h2>
              <p className="text-xs text-[#615B52]">
                Your bookmarked community venues stored in your account.
              </p>
            </div>
            <Link href="/halls">
              <Button variant="outline" size="sm" className="text-xs">
                Browse Halls
              </Button>
            </Link>
          </div>

          {favoriteHalls.length === 0 ? (
            <p className="text-xs text-[#8A8275] py-3">
              You haven&apos;t saved any halls yet. Click the heart button on any hall card in the{' '}
              <Link href="/halls" className="text-[#1A3B2B] font-semibold underline">
                Community Halls Directory
              </Link>{' '}
              to save it here.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {favoriteHalls.map((hall) => (
                <div
                  key={hall.id}
                  className="rounded-xl border border-[#E5DFD5] bg-[#FBF9F5] p-3.5 flex flex-col justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <Link
                      href={`/halls/${hall.slug}`}
                      className="font-bold text-sm text-[#1C1917] hover:text-[#1A3B2B] hover:underline block"
                    >
                      {hall.name}
                    </Link>
                    <div className="flex items-center gap-1 text-[11px] text-[#615B52]">
                      <MapPin className="w-3 h-3 text-[#C85A32] shrink-0" />
                      <span>
                        {hall.location} • {hall.neighborhood}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#4D4841] pt-1">
                      <strong>₹{hall.hourlyRate}/hr</strong> • Cap. {hall.capacity} guests
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5DFD5]">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={removingFavId === hall.id}
                      onClick={() => handleRemoveFavorite(hall.id)}
                      className="text-[11px] text-[#B42318] border-[#FECDCA] hover:bg-[#FEF3F2] gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{removingFavId === hall.id ? 'Removing...' : 'Remove'}</span>
                    </Button>
                    <Link href={`/halls/${hall.slug}`}>
                      <Button variant="primary" size="sm" className="text-[11px] gap-1">
                        <span>View &amp; Book</span>
                        <ArrowRight className="w-3 h-3" />
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {damageReports.length > 0 && (
          <section className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-3">
            <h2 className="text-base font-bold text-[#1C1917]">
              Post-Event Hall Inspection Reports ({damageReports.length})
            </h2>
            <div className="space-y-2.5 text-xs">
              {damageReports.map((r) => (
                <div
                  key={r.id}
                  className="p-3.5 rounded-lg border border-[#E5DFD5] bg-[#FBF9F5] space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#1C1917]">
                      {r.bookingReference} — {r.hallName}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white border border-[#E5DFD5]">
                      {r.status === 'NO_DAMAGE'
                        ? 'No Damage'
                        : r.status === 'UNDER_REVIEW'
                        ? 'Under Review'
                        : 'Penalty Assessed'}
                    </span>
                  </div>
                  {r.beforeConditionNotes && (
                    <p className="text-[11px] text-[#615B52]">
                      <strong>Before Event:</strong> {r.beforeConditionNotes}
                    </p>
                  )}
                  <p className="text-[#4D4841]">
                    <strong>Post-Event / Findings:</strong> {r.damageDescription}
                  </p>
                  <div className="flex flex-wrap gap-4 text-[11px] text-[#615B52]">
                    <span>Inspection: {formatDateInAppTz(r.inspectionDate)}</span>
                    <span>Repair Estimate: ₹{r.repairCost.toLocaleString('en-IN')}</span>
                    {r.disputeDeadline && (
                      <span>Dispute Deadline: {formatDateInAppTz(r.disputeDeadline)}</span>
                    )}
                  </div>
                  {r.disputeStatus === 'OPEN' && r.disputeReason && (
                    <p className="text-[11px] text-[#9A3412] bg-[#FAEEE8] p-2 rounded border border-[#F1CEBF]">
                      <strong>Dispute Submitted:</strong> {r.disputeReason}
                    </p>
                  )}
                  {(r.status !== 'NO_DAMAGE' || r.repairCost > 0) &&
                    r.disputeStatus !== 'OPEN' &&
                    (!r.disputeDeadline || (nowMs > 0 && nowMs <= new Date(r.disputeDeadline).getTime())) && (
                      <div className="pt-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setDisputeTarget(r);
                            setDisputeReason('');
                            setDisputeError(null);
                          }}
                          className="text-[11px] text-[#B42318] border-[#FECDCA] hover:bg-[#FEF3F2]"
                        >
                          Dispute Charge / Assessment
                        </Button>
                      </div>
                    )}
                  {r.evidence.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {r.evidence.map((ev) => (
                        <a
                          key={ev.id}
                          href={`/api/admin/damage-reports/evidence?reportId=${encodeURIComponent(r.id)}&path=${encodeURIComponent(ev.path)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] text-[#1A3B2B] underline font-medium"
                        >
                          View {ev.name}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {multiGroups.length > 0 && (
          <section className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DFD5] pb-3">
              <div>
                <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#1A3B2B]" />
                  <span>Multi-Hall Group Bookings ({multiGroups.length})</span>
                </h2>
                <p className="text-xs text-[#615B52]">
                  Grouped applications covering multiple halls or dates under one reference.
                </p>
              </div>
              <Link href="/request">
                <Button variant="outline" size="sm" className="text-xs">
                  New Multi-Hall Request
                </Button>
              </Link>
            </div>
            <div className="space-y-3">
              {multiGroups.map((grp) => {
                const grpStatus = grp.status || 'PENDING';
                return (
                  <div
                    key={grp.id}
                    className="p-4 rounded-lg border border-[#E5DFD5] bg-[#FBF9F5] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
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
                        <h3 className="text-sm font-bold text-[#1C1917]">{grp.eventName}</h3>
                      </div>
                      <div className="text-right text-xs">
                        {grp.combinedCapacity ? (
                          <div className="text-[#615B52]">
                            Combined Capacity: <strong className="text-[#1C1917]">{grp.combinedCapacity} guests</strong>
                          </div>
                        ) : null}
                        <div className="text-[#615B52]">
                          Est. Total:{' '}
                          <strong className="text-[#1A3B2B]">
                            ₹{grp.combinedEstimatedTotal.toLocaleString('en-IN')}
                          </strong>
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {grp.items.map((item) => (
                        <div
                          key={item.bookingId}
                          className="p-2.5 rounded border border-[#E5DFD5] bg-white text-xs flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-[#1C1917] truncate">{item.hallName}</div>
                            <div className="text-[11px] text-[#615B52]">
                              {item.bookingDate} &bull; {item.startTime}–{item.endTime} &bull;{' '}
                              <span className="font-mono">{item.referenceNumber}</span>
                            </div>
                          </div>
                          <Badge
                            variant={
                              item.status === 'APPROVED'
                                ? 'success'
                                : item.status === 'REJECTED'
                                ? 'danger'
                                : 'warning'
                            }
                            className="text-[10px] shrink-0"
                          >
                            {item.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {(() => {
          const upcomingApproved = bookings
            .filter(
              (b) =>
                b.status === 'APPROVED' &&
                (nowMs === 0 || new Date(b.endTime).getTime() >= nowMs)
            )
            .sort(
              (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
            );
          if (upcomingApproved.length === 0) return null;
          return (
            <section className="civic-card p-5 bg-white border border-[#CDE3D5] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DFD5] pb-3">
                <div>
                  <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#1A3B2B]" />
                    <span>Upcoming Approved Events ({upcomingApproved.length})</span>
                  </h2>
                  <p className="text-xs text-[#615B52]">
                    Add your confirmed reservations to Google Calendar or download an .ics file.
                  </p>
                </div>
              </div>
              <div className="space-y-3">
                {upcomingApproved.map((ev) => (
                  <div
                    key={`upcoming-${ev.id}`}
                    className="p-4 rounded-lg border border-[#E5DFD5] bg-[#FBF9F5] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-[#1A3B2B] bg-[#EBF3EE] px-2 py-0.5 rounded border border-[#CDE3D5]">
                            {ev.referenceNumber}
                          </span>
                          <span className="text-[11px] font-medium text-[#47433E]">
                            {ev.reminderEnabled === false
                              ? 'Reminder: Disabled'
                              : ev.reminderLeadHours
                              ? `Reminder: ${ev.reminderLeadHours}h before`
                              : 'Reminder: System default (24h before)'}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-[#1C1917]">{ev.eventName}</h3>
                        <p className="text-xs text-[#615B52]">
                          {ev.hallName} • {formatDateInAppTz(ev.startTime)} •{' '}
                          {formatTimeInAppTz(ev.startTime)} – {formatTimeInAppTz(ev.endTime)}
                        </p>
                      </div>
                      <Link
                        href={`/track?ref=${encodeURIComponent(ev.referenceNumber)}`}
                        className="text-xs font-semibold text-[#1A3B2B] hover:underline"
                      >
                        View Booking Details
                      </Link>
                    </div>
                    <CalendarExportButtons booking={ev} />
                  </div>
                ))}
              </div>
            </section>
          );
        })()}

        {bookings.length === 0 ? (
          <div className="civic-card p-12 bg-white border border-[#E5DFD5] text-center space-y-3">
            <FileText className="w-10 h-10 text-[#8A8275] mx-auto" />
            <h3 className="text-base font-bold text-[#1C1917]">No Booking Requests Found</h3>
            <p className="text-xs text-[#615B52] max-w-md mx-auto">
              You haven&apos;t submitted any community hall reservation requests while signed in with this account yet.
            </p>
            <div className="pt-2">
              <Link href="/halls">
                <Button variant="primary" size="sm">
                  Browse Community Halls
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-[#1C1917]">
              Your Booking Requests ({bookings.length})
            </h2>

            <div className="space-y-3">
              {bookings.map((b) => (
                <div
                  key={b.id}
                  className="civic-card p-5 bg-white border border-[#E5DFD5] hover:border-[#1A3B2B] transition-colors space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5DFD5] pb-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#1A3B2B]">
                          {b.referenceNumber}
                        </span>
                        <Badge status={b.status} />
                      </div>
                      <h3 className="text-base font-bold text-[#1C1917]">{b.eventName}</h3>
                      <p className="text-xs text-[#615B52]">{b.hallName}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                      <Link href={`/track?ref=${encodeURIComponent(b.referenceNumber)}`}>
                        <Button variant="outline" size="sm" className="text-xs">
                          Track &amp; History
                        </Button>
                      </Link>
                      {b.status === 'APPROVED' && nowMs > 0 && new Date(b.endTime).getTime() <= nowMs && (
                        <Link href={`/feedback?ref=${encodeURIComponent(b.referenceNumber)}`}>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-xs text-[#C85A32] border-[#F1CEBF] hover:bg-[#FAEEE8]"
                          >
                            Rate Event
                          </Button>
                        </Link>
                      )}
                      {b.status === 'APPROVED' && (
                        <>
                          <a
                            href={`/api/bookings/${encodeURIComponent(b.id)}/confirmation?format=pdf`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#1A3B2B] text-white hover:bg-[#132B20] text-xs font-semibold transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Confirmation PDF</span>
                          </a>
                          <a
                            href={`/api/bookings/${encodeURIComponent(b.id)}/confirmation?format=html`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#D8CBB8] bg-white text-[#1C1917] hover:bg-[#FBF9F5] text-xs font-semibold transition-colors"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Print</span>
                          </a>
                        </>
                      )}
                      {b.status === 'APPROVED' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setAmendTarget(b)}
                          className="text-xs gap-1 text-[#1A3B2B] border-[#1A3B2B]/40 hover:bg-[#EBF3EE]"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          <span>Reschedule / Amend</span>
                        </Button>
                      )}
                      {b.status === 'PENDING' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setModTarget({ booking: b, type: 'CHANGE' });
                            setModReason('');
                            setModChanges('');
                            setModError(null);
                          }}
                          className="text-xs gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Request Change</span>
                        </Button>
                      )}
                      {b.status === 'APPROVED' && (
                        <>
                          <a
                            href={`/api/bookings/${encodeURIComponent(b.id)}/confirmation?format=pdf`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#1A3B2B] text-white hover:bg-[#132B20] text-xs font-semibold transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Confirmation PDF</span>
                          </a>
                          <a
                            href={`/api/bookings/${encodeURIComponent(b.id)}/confirmation?format=html`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#D8CBB8] bg-white text-[#1C1917] hover:bg-[#FBF9F5] text-xs font-semibold transition-colors"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Print</span>
                          </a>
                        </>
                      )}
                      {b.status === 'APPROVED' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setModTarget({ booking: b, type: 'CANCELLATION' });
                            setModReason('');
                            setModChanges('');
                            setModError(null);
                          }}
                          className="text-xs gap-1 text-[#B42318] border-[#FECDCA] hover:bg-[#FEF3F2]"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Request Cancellation</span>
                        </Button>
                      )}
                      {b.status === 'PENDING' && (
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => {
                            setCancelTarget(b);
                            setCancelReason('');
                            setCancelError(null);
                          }}
                          className="text-xs gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Cancel Request
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-[#615B52]">
                    <div>
                      <span className="block text-[11px] text-[#8A8275]">Event Date</span>
                      <span className="font-medium text-[#1C1917]">{formatDateInAppTz(b.startTime)}</span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-[#8A8275]">Time ({tzLabel})</span>
                      <span className="font-medium text-[#1C1917]">
                        {formatTimeInAppTz(b.startTime)} – {formatTimeInAppTz(b.endTime)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-[#8A8275]">Attendees</span>
                      <span className="font-medium text-[#1C1917]">{b.expectedAttendees} guests</span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-[#8A8275]">Submitted On</span>
                      <span className="font-medium text-[#1C1917]">{formatDateInAppTz(b.createdAt)}</span>
                    </div>
                  </div>

                  <div className="p-2.5 rounded bg-[#FBF9F5] border border-[#E5DFD5] text-xs text-[#615B52]">
                    <strong className="text-[#1C1917]">{STATUS_NOTICES[lang][b.status].label}:</strong>{' '}
                    {STATUS_NOTICES[lang][b.status].headline}
                    {b.decisionNotes ? ` — ${b.decisionNotes}` : ''}
                  </div>

                  {workflowProgressMap[b.id] && (
                    <ApprovalProgressTimeline progress={workflowProgressMap[b.id]} />
                  )}

                  {(bookingDocsMap[b.id] || []).length > 0 && (
                    <div className="p-3 rounded-lg bg-[#FBF9F5] border border-[#E5DFD5] space-y-2 text-xs">
                      <div className="font-bold text-[#1C1917] flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-[#1A3B2B]" />
                        <span>Uploaded Documents &amp; Verification</span>
                      </div>
                      <div className="space-y-1.5">
                        {(bookingDocsMap[b.id] || []).map((doc) => {
                          const vStatus = doc.verificationStatus || 'PENDING_REVIEW';
                          return (
                            <div
                              key={doc.id}
                              className="p-2 rounded bg-white border border-[#E5DFD5] space-y-1.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <a
                                  href={`/api/bookings/documents?bookingId=${encodeURIComponent(b.id)}&path=${encodeURIComponent(doc.path)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-semibold text-[#1A3B2B] hover:underline truncate"
                                >
                                  {doc.name}
                                </a>
                                <Badge
                                  variant={
                                    vStatus === 'VERIFIED'
                                      ? 'success'
                                      : vStatus === 'REJECTED_REPLACEMENT_REQUIRED'
                                      ? 'danger'
                                      : 'warning'
                                  }
                                  className="text-[10px]"
                                >
                                  {vStatus === 'VERIFIED'
                                    ? 'Verified'
                                    : vStatus === 'REJECTED_REPLACEMENT_REQUIRED'
                                    ? 'Replacement Required'
                                    : 'Pending Review'}
                                </Badge>
                              </div>
                              {doc.rejectionReason && (
                                <p className="text-[11px] text-[#B42318]">
                                  Staff Note: {doc.rejectionReason}
                                </p>
                              )}
                              {vStatus === 'REJECTED_REPLACEMENT_REQUIRED' && (
                                <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-[#1A3B2B] cursor-pointer">
                                  <span>
                                    {replacingDocKey === doc.id
                                      ? 'Uploading replacement...'
                                      : 'Upload Replacement Document:'}
                                  </span>
                                  <input
                                    type="file"
                                    accept=".pdf,.jpg,.jpeg,.png,.webp"
                                    disabled={replacingDocKey === doc.id}
                                    onChange={async (e) => {
                                      const file = e.target.files?.[0];
                                      e.target.value = '';
                                      if (!file) return;
                                      setReplacingDocKey(doc.id);
                                      try {
                                        const fd = new FormData();
                                        fd.append('file', file);
                                        fd.append('bookingId', b.id);
                                        if (doc.requirementLabel) {
                                          fd.append('requirementLabel', doc.requirementLabel);
                                        }
                                        const res = await fetch('/api/bookings/documents', {
                                          method: 'POST',
                                          body: fd,
                                        });
                                        const data = await res.json();
                                        if (res.ok && data.document) {
                                          setBookingDocsMap((prev) => ({
                                            ...prev,
                                            [b.id]: [...(prev[b.id] || []), data.document],
                                          }));
                                          setActionBanner(
                                            `Uploaded replacement document "${data.document.name}" for ${b.referenceNumber}.`
                                          );
                                        }
                                      } finally {
                                        setReplacingDocKey(null);
                                      }
                                    }}
                                    className="text-[11px]"
                                  />
                                </label>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {(() => {
                    const cancelReqs = cancellationRequests.filter((r) => r.bookingId === b.id);
                    const bookingAmends = amendments.filter((a) => a.bookingId === b.id);
                    if (cancelReqs.length === 0 && bookingAmends.length === 0) return null;
                    return (
                      <div className="space-y-1.5">
                        {cancelReqs.map((cr) => (
                          <div
                            key={cr.id}
                            className="p-2.5 rounded bg-[#FEF6EE] border border-[#F1CEBF] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div>
                              <span className="font-mono font-bold text-[#1C1917]">
                                {cr.requestReference}
                              </span>{' '}
                              <span className="font-semibold text-[#C85A32]">
                                Cancellation Request: {cr.status}
                              </span>
                              <span className="block text-[11px] text-[#615B52] mt-0.5">
                                Reason: {cr.reason}
                                {cr.decisionNotes ? ` • Decision: ${cr.decisionNotes}` : ''}
                              </span>
                            </div>
                            <Badge
                              variant={
                                cr.status === 'APPROVED'
                                  ? 'danger'
                                  : cr.status === 'REJECTED'
                                  ? 'warning'
                                  : 'neutral'
                              }
                              className="text-[10px] shrink-0"
                            >
                              {cr.status}
                            </Badge>
                          </div>
                        ))}
                        {bookingAmends.map((am) => (
                          <div
                            key={am.id}
                            className="p-2.5 rounded bg-[#EBF3EE] border border-[#CDE3D5] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div>
                              <span className="font-mono font-bold text-[#1C1917]">
                                {am.amendmentReference}
                              </span>{' '}
                              <span className="font-semibold text-[#1A3B2B]">
                                Reschedule / Amendment: {am.status}
                              </span>
                              <span className="block text-[11px] text-[#615B52] mt-0.5">
                                Requested: {am.requestedDate} ({am.requestedStartTime} – {am.requestedEndTime})
                                {am.decisionNotes ? ` • Decision: ${am.decisionNotes}` : ''}
                              </span>
                            </div>
                            <Badge
                              variant={
                                am.status === 'APPROVED'
                                  ? 'success'
                                  : am.status === 'REJECTED'
                                  ? 'danger'
                                  : 'warning'
                              }
                              className="text-[10px] shrink-0"
                            >
                              {am.status}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    );
                  })()}

                  {(b.status === 'APPROVED' || b.status === 'PENDING') && (
                    <ClosureRebookingBanner
                      booking={b}
                      defaultEmail={b.requesterEmail || currentUser?.email}
                    />
                  )}

                  {b.status === 'APPROVED' && (
                    <>
                      <div className="p-3 rounded-lg bg-[#FBF9F5] border border-[#E5DFD5] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 text-[#1C1917]">
                          <BellRing className="w-4 h-4 text-[#1A3B2B] shrink-0" />
                          <span>
                            <strong>Event Reminder:</strong>{' '}
                            {b.reminderEnabled === false
                              ? 'Disabled'
                              : b.reminderLeadHours
                              ? `${b.reminderLeadHours} hours before event`
                              : 'Standard (24 hours before)'}
                          </span>
                        </div>
                        <select
                          aria-label={`Reminder preference for ${b.referenceNumber}`}
                          value={
                            b.reminderEnabled === false
                              ? 'none'
                              : b.reminderLeadHours
                              ? String(b.reminderLeadHours)
                              : 'default'
                          }
                          onChange={async (e) => {
                            const val = e.target.value;
                            const payload =
                              val === 'none'
                                ? { reminderEnabled: false, reminderLeadHours: null }
                                : val === 'default'
                                ? { reminderEnabled: true, reminderLeadHours: null }
                                : { reminderEnabled: true, reminderLeadHours: Number(val) };
                            const res = await fetch(
                              `/api/bookings/${encodeURIComponent(b.id)}/preferences`,
                              {
                                method: 'PATCH',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify(payload),
                              }
                            );
                            if (res.ok) {
                              setBookings((prev) =>
                                prev.map((item) =>
                                  item.id === b.id
                                    ? {
                                        ...item,
                                        reminderEnabled: payload.reminderEnabled,
                                        reminderLeadHours: payload.reminderLeadHours,
                                      }
                                    : item
                                )
                              );
                              setActionBanner(
                                `Updated reminder preference for ${b.referenceNumber}.`
                              );
                            }
                          }}
                          className="h-8 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs text-[#1C1917]"
                        >
                          <option value="default">Standard (24h before)</option>
                          <option value="48">48h before event</option>
                          <option value="12">12h before event</option>
                          <option value="none">No reminder</option>
                        </select>
                      </div>
                      <BookingPassCard booking={b} />
                      <EventPlanningWorkspace booking={b} />
                      <CalendarExportButtons booking={b} />
                      <VenueAccessCard bookingId={b.id} bookingStatus={b.status} />
                      <DepositTrackingCard bookingId={b.id} bookingReference={b.referenceNumber} />
                    </>
                  )}

                  {b.status === 'APPROVED' && paymentsByBooking[b.id] && (() => {
                    const p = paymentsByBooking[b.id];
                    return (
                      <div className="p-3.5 rounded-lg bg-[#FBF9F5] border border-[#E5DFD5] space-y-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-[#1C1917]">
                            Payment &amp; Balance Summary
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white border border-[#E5DFD5] text-[#1A3B2B]">
                            {p.paymentStatus.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-[#615B52]">
                          <div>Total: <strong className="text-[#1C1917]">₹{p.totalAmount.toLocaleString('en-IN')}</strong></div>
                          <div>Deposit: <strong className="text-[#1C1917]">₹{p.depositAmount.toLocaleString('en-IN')}</strong></div>
                          <div>Paid: <strong className="text-[#1A3B2B]">₹{p.amountPaid.toLocaleString('en-IN')}</strong></div>
                          <div>Balance Due: <strong className="text-[#C85A32]">₹{p.balanceDue.toLocaleString('en-IN')}</strong></div>
                        </div>
                        {p.refundedAmount > 0 && (
                          <div className="text-[11px] text-[#615B52]">
                            Refunded: <strong className="text-[#1C1917]">₹{p.refundedAmount.toLocaleString('en-IN')}</strong>
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {p.balanceDue > 0 && (
                            <>
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                disabled={payingKey !== null}
                                onClick={() => handleStartPayment(b.id, 'FULL')}
                                className="text-xs"
                              >
                                {payingKey === `${b.id}-FULL`
                                  ? 'Redirecting...'
                                  : `Pay Balance (₹${p.balanceDue.toLocaleString('en-IN')})`}
                              </Button>
                              {p.amountPaid === 0 && p.depositAmount > 0 && p.depositAmount < p.balanceDue && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={payingKey !== null}
                                  onClick={() => handleStartPayment(b.id, 'DEPOSIT')}
                                  className="text-xs"
                                >
                                  {payingKey === `${b.id}-DEPOSIT`
                                    ? 'Redirecting...'
                                    : `Pay Deposit Only (₹${p.depositAmount.toLocaleString('en-IN')})`}
                                </Button>
                              )}
                            </>
                          )}
                          <a
                            href={`/api/bookings/${encodeURIComponent(b.id)}/receipt?format=html`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Button type="button" variant="outline" size="sm" className="text-xs">
                              Printable / PDF Receipt
                            </Button>
                          </a>
                          {p.amountPaid > p.refundedAmount && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setRefundBookingTarget(b);
                                setRefundRequestReason('');
                                setRefundRequestError(null);
                              }}
                              className="text-xs text-[#C85A32] border-[#F1CEBF] hover:bg-[#FAEEE8]"
                            >
                              Request Refund
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              ))}
            </div>

            {digitalDocuments.length > 0 && (
              <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-3 mt-6">
                <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#1C1917] flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-[#1A3B2B]" />
                      Digital Document History
                    </h3>
                    <p className="text-xs text-[#615B52]">
                      Downloadable booking confirmations, fee receipts, and printable QR passes generated from live records.
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#615B52]">
                    {digitalDocuments.length} document{digitalDocuments.length === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="divide-y divide-[#EFECE6]">
                  {digitalDocuments.map((doc) => (
                    <div
                      key={doc.id}
                      className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-[#1C1917] block">{doc.title}</span>
                        <span className="text-[11px] text-[#615B52]">
                          {doc.hallName} &bull; Updated {formatDateInAppTz(doc.issuedAt)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={doc.downloadUrl}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#1A3B2B] bg-[#EBF3EE] text-[#1A3B2B] hover:bg-[#DCECE2] font-semibold"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </a>
                        {doc.printableUrl && (
                          <a
                            href={doc.printableUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#D8CBB8] bg-white text-[#1C1917] hover:bg-[#FBF9F5] font-semibold"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Print View</span>
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Refund Request Modal */}
        <Modal
          isOpen={Boolean(refundBookingTarget)}
          onClose={() => setRefundBookingTarget(null)}
          title="Request Payment Refund"
          description={
            refundBookingTarget
              ? `${refundBookingTarget.referenceNumber} • ${refundBookingTarget.hallName}`
              : undefined
          }
          maxWidth="md"
        >
          {refundBookingTarget && (
            <form onSubmit={handleSubmitRefundRequest} className="space-y-4 text-xs">
              {refundRequestError && <Alert variant="error">{refundRequestError}</Alert>}
              <p className="text-[#615B52] leading-relaxed">
                Eligible refunds are reviewed by municipal facility administrators against cancellation and deposit policies.
              </p>
              <div>
                <label className="block font-semibold text-[#1C1917] mb-1">
                  Reason for Refund Request *
                </label>
                <textarea
                  required
                  rows={3}
                  value={refundRequestReason}
                  onChange={(e) => setRefundRequestReason(e.target.value)}
                  placeholder="Describe why you are requesting a refund..."
                  className="w-full p-2.5 rounded-md border border-[#E5DFD5] bg-[#FBF9F5]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#E5DFD5]">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setRefundBookingTarget(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={refundSubmitting}
                  className="bg-[#1A3B2B] text-white"
                >
                  {refundSubmitting ? 'Submitting...' : 'Submit Refund Request'}
                </Button>
              </div>
            </form>
          )}
        </Modal>

        {/* Cancel Pending Request Confirmation Modal */}
        <Modal
          isOpen={Boolean(cancelTarget)}
          onClose={() => setCancelTarget(null)}
          title="Cancel Pending Booking Request"
          description={cancelTarget ? `${cancelTarget.referenceNumber} • ${cancelTarget.eventName}` : ''}
          maxWidth="md"
        >
          <div className="space-y-4 text-xs">
            {cancelError && <Alert variant="error">{cancelError}</Alert>}
            <p className="text-[#615B52] leading-relaxed">
              Are you sure you want to withdraw this pending booking request? Cancelled requests cannot be re-opened; you can submit a new request anytime.
            </p>
            <div>
              <label htmlFor="cancel-reason" className="block font-semibold text-[#1C1917] mb-1">
                Cancellation Note (Optional)
              </label>
              <input
                id="cancel-reason"
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Event date changed"
                className="w-full px-3 py-2 rounded border border-[#E5DFD5] bg-[#FBF9F5]"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E5DFD5]">
              <Button variant="outline" size="sm" onClick={() => setCancelTarget(null)} disabled={isCancelling}>
                Keep Request
              </Button>
              <Button variant="destructive" size="sm" onClick={handleConfirmCancel} isLoading={isCancelling}>
                Confirm Cancellation
              </Button>
            </div>
          </div>
        </Modal>

        <Modal
          isOpen={Boolean(amendTarget)}
          onClose={() => setAmendTarget(null)}
          title="Request Booking Amendment"
          description={
            amendTarget
              ? `${amendTarget.referenceNumber} • ${amendTarget.hallName}`
              : undefined
          }
        >
          {amendTarget && (
            <BookingAmendmentPanel
              booking={amendTarget}
              defaultEmail={amendTarget.requesterEmail || currentUser?.email}
              onSubmitted={() => {
                setActionBanner(
                  `Amendment request submitted for ${amendTarget.referenceNumber}. Changes will apply once approved by staff.`
                );
              }}
            />
          )}
        </Modal>

        {/* Change / Cancellation Request Modal (Account) */}
        <Modal
          isOpen={Boolean(modTarget)}
          onClose={() => setModTarget(null)}
          title={
            modTarget?.type === 'CHANGE'
              ? 'Request Booking Change'
              : 'Request Booking Cancellation'
          }
          description={
            modTarget
              ? `${modTarget.booking.referenceNumber} • ${modTarget.booking.hallName}`
              : undefined
          }
          maxWidth="md"
        >
          {modTarget && (
            <form onSubmit={handleAccountModification} className="space-y-4 text-xs">
              {modError && <Alert variant="error">{modError}</Alert>}
              <p className="text-[#615B52] leading-relaxed">
                {modTarget.type === 'CHANGE'
                  ? 'Change requests require advance notice. Your original booking remains unchanged until staff review.'
                  : `Configured cancellation notice window is ${cancellationWindowHours} hours before event start. Approved time slots remain active until an administrator reviews and approves your cancellation.`}
              </p>
              {modTarget.type === 'CHANGE' && (
                <div>
                  <label className="block font-semibold text-[#1C1917] mb-1">
                    Requested Changes *
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={modChanges}
                    onChange={(e) => setModChanges(e.target.value)}
                    placeholder="e.g. Move time to 14:00 – 18:00 or update expected attendees"
                    className="w-full p-2.5 rounded-md border border-[#E5DFD5] bg-[#FBF9F5]"
                  />
                </div>
              )}
              <div>
                <label className="block font-semibold text-[#1C1917] mb-1">Reason *</label>
                <textarea
                  required
                  rows={2}
                  value={modReason}
                  onChange={(e) => setModReason(e.target.value)}
                  placeholder="Briefly explain why you are requesting this change or cancellation."
                  className="w-full p-2.5 rounded-md border border-[#E5DFD5] bg-[#FBF9F5]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#E5DFD5]">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setModTarget(null)}
                  className="text-xs"
                >
                  Close
                </Button>
                <Button
                  type="submit"
                  variant={modTarget.type === 'CANCELLATION' ? 'destructive' : 'primary'}
                  size="sm"
                  disabled={modSubmitting}
                  className="text-xs"
                >
                  {modSubmitting ? 'Submitting...' : 'Notify Staff & Submit'}
                </Button>
              </div>
            </form>
          )}
        </Modal>

        {/* Dispute Damage Assessment Modal */}
        <Modal
          isOpen={Boolean(disputeTarget)}
          onClose={() => setDisputeTarget(null)}
          title="Dispute Inspection Charge"
          description={
            disputeTarget
              ? `${disputeTarget.bookingReference} • ${disputeTarget.hallName}`
              : undefined
          }
          maxWidth="md"
        >
          {disputeTarget && (
            <form onSubmit={handleSubmitDispute} className="space-y-4 text-xs">
              {disputeError && <Alert variant="error">{disputeError}</Alert>}
              <p className="text-[#615B52]">
                Submitting a dispute places this assessment <strong>Under Review</strong> for staff
                re-evaluation.
              </p>
              <div>
                <label className="block font-semibold text-[#1C1917] mb-1">
                  Dispute Reason &amp; Explanation *
                </label>
                <textarea
                  required
                  rows={3}
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  placeholder="Explain why you are disputing the damage description or repair estimate..."
                  className="w-full p-2.5 rounded-md border border-[#E5DFD5] bg-[#FBF9F5]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#E5DFD5]">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDisputeTarget(null)}
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  size="sm"
                  disabled={disputeSubmitting}
                  className="text-xs"
                >
                  {disputeSubmitting ? 'Submitting...' : 'Submit Dispute'}
                </Button>
              </div>
            </form>
          )}
        </Modal>
      </div>
    );
  }

  return (
    <CitizenAuthCard
      initialMode="signin"
      redirectTo="/my-requests"
      onAuthenticated={refreshUserAndBookings}
    />
  );
}
