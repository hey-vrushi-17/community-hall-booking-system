import { NextRequest, NextResponse } from 'next/server';
import {
  bookingFormSchema,
  validateBookingBusinessRules,
} from '@/lib/validation/booking-schema';
import {
  bookingStore,
  createBookingRequest,
  getBookingByReference,
  getAllBookings,
  getUserBookings,
  getBookingHistoryForTracking,
  findDuplicateUserBookings,
} from '@/lib/services/booking-store';
import { listEventDocumentRequirements } from '@/lib/services/document-verification-service';
import { checkSlotAvailability } from '@/lib/services/availability-service';
import { DatabaseSetupError, getHallById } from '@/lib/services/hall-service';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { zonedLocalToUtcDate } from '@/lib/utils/timezone';
import { Booking } from '@/types';
import { complianceStore } from '@/lib/services/compliance-store';
import { COMPLIANCE_VERSIONS, calculateBookingFeeSummary } from '@/lib/config/compliance-config';
import { calculateSetupAndEquipmentCharges } from '@/lib/config/equipment-catalog';
import { validateEquipmentAllocationForHall } from '@/lib/services/inventory-store';
import {
  sendAdminNewBookingNoticeEmail,
  sendBookingReceiptEmail,
} from '@/lib/services/email-service';
import {
  notifyAdminsNewBookingRequest,
  notifyCustomerBookingReceived,
} from '@/lib/services/in-app-notification-service';
import { markWaitlistConvertedIfMatching } from '@/lib/services/waitlist-store';
import { getMultiBookingGroupByReference } from '@/lib/services/multi-booking-store';
import { getRecurringSeriesByReference } from '@/lib/services/recurring-booking-store';
import { normalizeLanguage, SUBMISSION_API_MESSAGES } from '@/lib/i18n/notices';

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '•••@•••';
  const visible = local.slice(0, 2);
  return `${visible}***@${domain}`;
}

function maskPhone(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.length <= 4) return '••••';
  return `${'•'.repeat(Math.max(4, trimmed.length - 4))}${trimmed.slice(-4)}`;
}

function redactBookingForPublicLookup(booking: Booking): Booking {
  return {
    ...booking,
    requesterEmail: maskEmail(booking.requesterEmail),
    requesterPhone: maskPhone(booking.requesterPhone),
    accessibilityRequest: null,
    specialRequests: null,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const validation = bookingFormSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          error: 'Validation failed. Please correct the highlighted fields.',
          issues: validation.error.issues,
        },
        { status: 422 }
      );
    }

    const data = validation.data;
    const hall = await getHallById(data.hallId);
    const ruleViolations = validateBookingBusinessRules(data, hall);

    if (ruleViolations.length > 0) {
      return NextResponse.json(
        {
          error: ruleViolations[0].message,
          issues: ruleViolations.map((v) => ({ path: [v.field], message: v.message })),
        },
        { status: 422 }
      );
    }

    // Validate setup/equipment options and price estimate on the server
    const setupCharges = hall
      ? calculateSetupAndEquipmentCharges({
          hall,
          roomLayout: data.roomLayout,
          equipmentRequests: data.equipmentRequests,
        })
      : { layoutFee: 0, equipmentFee: 0, totalExtraCharges: 0, lineItems: [], invalidItems: [] };

    if (setupCharges.invalidItems.length > 0) {
      return NextResponse.json(
        { error: setupCharges.invalidItems[0], invalidItems: setupCharges.invalidItems },
        { status: 422 }
      );
    }

    if (hall && data.equipmentRequests && data.equipmentRequests.length > 0) {
      const invCheck = await validateEquipmentAllocationForHall(hall.id, data.equipmentRequests);
      if (!invCheck.valid) {
        return NextResponse.json(
          { error: invCheck.error || 'Requested equipment is unavailable in this hall.' },
          { status: 422 }
        );
      }
    }

    const serverFeeSummary = hall
      ? calculateBookingFeeSummary(
          hall.hourlyRate,
          data.startTime,
          data.endTime,
          setupCharges.totalExtraCharges
        )
      : null;
    if (!serverFeeSummary) {
      return NextResponse.json(
        { error: 'Unable to calculate booking fee estimate for the selected time slot.' },
        { status: 422 }
      );
    }
    if (
      data.estimatedTotal !== undefined &&
      Math.abs(data.estimatedTotal - serverFeeSummary.estimatedTotalDueOnApproval) > 1
    ) {
      return NextResponse.json(
        {
          error:
            'Submitted price estimate does not match the hall’s stored hourly rate and fee calculation.',
          expectedFeeSummary: serverFeeSummary,
        },
        { status: 422 }
      );
    }

    const startDateTime = zonedLocalToUtcDate(data.bookingDate, data.startTime);
    const endDateTime = zonedLocalToUtcDate(data.bookingDate, data.endTime);
    const availability = await checkSlotAvailability(data.hallId, startDateTime, endDateTime);

    if (!availability.isAvailable) {
      return NextResponse.json(
        {
          error: 'The requested time slot is not available.',
          details: availability.message,
          conflicts: {
            bookings: availability.conflictingBookings.map((b) => ({
              event: b.eventName,
              start: b.startTime,
              end: b.endTime,
            })),
            maintenance: availability.conflictingMaintenance.map((m) => ({
              title: m.title,
              start: m.startTime,
              end: m.endTime,
            })),
          },
        },
        { status: 409 }
      );
    }

    let userId: string | null = null;
    let verifiedAccountEmail: string | null = null;
    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      if (!supabase) {
        return NextResponse.json(
          { error: 'Authentication service is unavailable. Please try again.' },
          { status: 503 }
        );
      }
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData?.user?.id) {
        return NextResponse.json(
          { error: 'Please sign in or register before submitting a booking request.' },
          { status: 401 }
        );
      }
      userId = authData.user.id;
      verifiedAccountEmail = authData.user.email?.trim().toLowerCase() || null;

      if (
        verifiedAccountEmail &&
        data.requesterEmail &&
        data.requesterEmail.trim().toLowerCase() !== verifiedAccountEmail
      ) {
        return NextResponse.json(
          {
            error:
              'You can only submit booking requests using your own signed-in account email.',
          },
          { status: 403 }
        );
      }
    }

    const effectiveRequesterEmail = verifiedAccountEmail || data.requesterEmail.trim().toLowerCase();

    if (!data.allowDuplicateBooking) {
      const duplicates = await findDuplicateUserBookings({
        hallId: data.hallId,
        bookingDate: data.bookingDate,
        requesterEmail: effectiveRequesterEmail,
        userId,
      });
      if (duplicates.length > 0) {
        return NextResponse.json(
          {
            error:
              'You already have a pending or approved booking request for this hall on this date. Please review your existing request before submitting another.',
            duplicateBookings: duplicates.map((b) => ({
              id: b.id,
              referenceNumber: b.referenceNumber,
              hallName: b.hallName || 'Community Hall',
              eventName: b.eventName,
              status: b.status,
              startTime: b.startTime,
              endTime: b.endTime,
            })),
          },
          { status: 409 }
        );
      }
    }

    if (isSupabaseConfigured()) {
      const eventRequirements = await listEventDocumentRequirements(data.eventType);
      const mandatoryDocs = eventRequirements.filter((r) => r.isRequired);
      if (mandatoryDocs.length > 0 && (!data.documents || data.documents.length < mandatoryDocs.length)) {
        const missingNames = mandatoryDocs.map((m) => m.documentName).join(', ');
        return NextResponse.json(
          {
            error: `Please upload the required document(s) for ${data.eventType}: ${missingNames}.`,
          },
          { status: 422 }
        );
      }
    }

    const setupSummaryNote =
      data.roomLayout || setupCharges.lineItems.length > 0
        ? [
            data.roomLayout ? `Layout: ${data.roomLayout}` : '',
            ...setupCharges.lineItems.map((item) => `${item.label} (₹${item.amount})`),
          ]
            .filter(Boolean)
            .join('; ')
        : '';

    const cookieLang = request.cookies.get('civicspaces_lang')?.value;
    const preferredLanguage = normalizeLanguage(data.preferredLanguage || cookieLang);

    const normalizedBookingData = setupSummaryNote
      ? {
          ...data,
          requesterEmail: effectiveRequesterEmail,
          preferredLanguage,
          specialRequests: [setupSummaryNote, data.specialRequests?.trim() || '']
            .filter(Boolean)
            .join(' | '),
        }
      : { ...data, requesterEmail: effectiveRequesterEmail, preferredLanguage };

    const newBooking = await createBookingRequest(normalizedBookingData, userId);

    try {
      await markWaitlistConvertedIfMatching({
        hallId: data.hallId,
        bookingDate: data.bookingDate,
        startTime: data.startTime,
        endTime: data.endTime,
        requesterEmail: effectiveRequesterEmail,
        userId,
      });
    } catch {
      // Non-blocking: booking creation still succeeds
    }

    // Record GDPR Art. 6(1)(b) terms/payment acknowledgement and optional unbundled Art. 6(1)(a) marketing opt-in
    try {
      await complianceStore.recordConsent({
        userId,
        subjectEmail: effectiveRequesterEmail,
        consentType: 'TERMS_AND_PRIVACY',
        granted: true,
        policyVersion: COMPLIANCE_VERSIONS.termsAndConditions,
        source: 'booking_submission',
        legalBasis: 'GDPR Art. 6(1)(b) Pre-contractual & Facility Terms Acceptance',
        metadata: { referenceNumber: newBooking.referenceNumber },
      });

      if (data.marketingOptIn) {
        await complianceStore.recordConsent({
          userId,
          subjectEmail: data.requesterEmail,
          consentType: 'MARKETING_EMAIL',
          granted: true,
          policyVersion: COMPLIANCE_VERSIONS.privacyPolicy,
          source: 'booking_submission_opt_in',
          legalBasis: 'GDPR Art. 6(1)(a) Unbundled Explicit Consent',
          metadata: { referenceNumber: newBooking.referenceNumber },
        });
      }
    } catch {
      // Non-blocking: booking submission succeeds even if optional compliance migration is not yet applied
    }

    let emailResult: Awaited<ReturnType<typeof sendBookingReceiptEmail>> = {
      sent: false,
      reason: 'EMAIL_DISPATCH_ERROR',
    };
    try {
      const [receiptRes] = await Promise.all([
        sendBookingReceiptEmail(newBooking, hall),
        sendAdminNewBookingNoticeEmail(newBooking, hall),
        notifyCustomerBookingReceived(newBooking),
        notifyAdminsNewBookingRequest(newBooking),
      ]);
      emailResult = receiptRes;
    } catch (emailErr) {
      console.error('Booking notification dispatch failed unexpectedly:', emailErr);
    }
    if (!emailResult.sent) {
      try {
        await bookingStore.recordAuditEvent({
          actorId: userId,
          actorEmail: data.requesterEmail,
          action: 'EMAIL_DELIVERY_FAILED',
          entityType: 'Booking',
          entityId: newBooking.id,
          summary: `Receipt email delivery failed for ${newBooking.referenceNumber} (${emailResult.reason || 'UNKNOWN_ERROR'})`,
          metadata: {
            event: 'RECEIPT_SUBMITTED',
            reason: emailResult.reason || 'UNKNOWN_ERROR',
            provider: emailResult.provider || null,
          },
        });
      } catch {
        // Non-blocking: keep booking record
      }
    }

    return NextResponse.json(
      {
        success: true,
        booking: newBooking,
        feeSummary: serverFeeSummary,
        emailNotification: emailResult,
        message: SUBMISSION_API_MESSAGES[preferredLanguage],
        referenceNumber: newBooking.referenceNumber,
        status: newBooking.status,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    rethrowNextControlFlowError(error);
    if (error instanceof DatabaseSetupError) {
      return NextResponse.json(
        { error: 'Booking service is temporarily unavailable: database schema not ready.', details: error.message },
        { status: 503 }
      );
    }
    console.error('Submit booking error:', error);
    return NextResponse.json(
      { error: 'Failed to process booking submission. Please verify your connection.' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const ref = searchParams.get('ref');
    const userOnly = searchParams.get('userOnly') === 'true';

    // 1. Reference number tracking lookup
    if (ref) {
      if (ref.trim().toUpperCase().startsWith('REC-')) {
        const recurringSeries = await getRecurringSeriesByReference(ref);
        if (!recurringSeries) {
          return NextResponse.json(
            { error: `No recurring booking schedule found matching reference "${ref}".` },
            { status: 404 }
          );
        }
        return NextResponse.json(
          {
            recurringSeries: {
              ...recurringSeries,
              requesterEmail: maskEmail(recurringSeries.requesterEmail),
              requesterPhone: maskPhone(recurringSeries.requesterPhone),
            },
          },
          { headers: { 'Cache-Control': 'no-store' } }
        );
      }

      if (ref.trim().toUpperCase().startsWith('MBK-')) {
        const multiGroup = await getMultiBookingGroupByReference(ref);
        if (!multiGroup) {
          return NextResponse.json(
            { error: `No multi-hall application found matching reference "${ref}".` },
            { status: 404 }
          );
        }
        return NextResponse.json(
          {
            multiGroup: {
              ...multiGroup,
              requesterEmail: maskEmail(multiGroup.requesterEmail),
              requesterPhone: maskPhone(multiGroup.requesterPhone),
            },
          },
          { headers: { 'Cache-Control': 'no-store' } }
        );
      }

      const booking = await getBookingByReference(ref);
      if (!booking) {
        return NextResponse.json(
          { error: `No booking request found matching reference "${ref}".` },
          { status: 404 }
        );
      }

      // Check if viewer is authorized for unredacted PII (owner or admin)
      let canViewPrivateDetails = false;
      const adminSession = await getAdminSession();
      if (adminSession.isAuthenticated) {
        canViewPrivateDetails = true;
      } else if (isSupabaseConfigured() && booking.userId) {
        const supabase = await createClient();
        const { data: authData } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
        if (authData?.user?.id === booking.userId) {
          canViewPrivateDetails = true;
        }
      }

      const history = await getBookingHistoryForTracking(booking.id);

      return NextResponse.json({
        booking: canViewPrivateDetails ? booking : redactBookingForPublicLookup(booking),
        history,
      });
    }

    // 2. Safe requester-scoped query for authenticated user
    if (userOnly) {
      let currentUserId: string | null = null;
      if (isSupabaseConfigured()) {
        const supabase = await createClient();
        if (supabase) {
          const { data: authData } = await supabase.auth.getUser();
          currentUserId = authData?.user?.id || null;
        }
      }

      if (!currentUserId) {
        return NextResponse.json(
          { error: 'Authentication required to view your user booking requests.' },
          { status: 401 }
        );
      }

      const userBookings = await getUserBookings(currentUserId);
      return NextResponse.json({ bookings: userBookings });
    }

    // 3. Admin-only full list
    const adminSession = await getAdminSession();
    if (!adminSession.isAuthenticated) {
      return NextResponse.json(
        { error: 'Unauthorized: Provide a booking reference number or sign in.' },
        { status: 403 }
      );
    }

    const bookings = await getAllBookings();
    return NextResponse.json({ bookings });
  } catch (error: unknown) {
    rethrowNextControlFlowError(error);
    if (error instanceof DatabaseSetupError) {
      return NextResponse.json(
        { error: 'Booking records are unavailable: database schema not ready.', details: error.message },
        { status: 503 }
      );
    }
    console.error('Fetch bookings error:', error);
    return NextResponse.json({ error: 'Failed to retrieve bookings' }, { status: 500 });
  }
}
