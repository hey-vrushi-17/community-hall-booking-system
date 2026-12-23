import { checkSlotAvailability, getDaySchedule } from '../src/lib/services/availability-service';
import {
  createBookingRequest,
  cancelOwnPendingBooking,
  approveBookingWithConcurrencyCheck,
  rejectBooking,
  getAdminDashboardSummary,
  createMaintenanceWindow,
  cancelMaintenanceWindow,
  getAuditEvents,
  confirmBookingCancellation,
} from '../src/lib/services/booking-store';
import {
  getAllHalls,
  getAllHallsAdmin,
  createHall,
  updateHall,
  archiveHall,
} from '../src/lib/services/hall-service';
import { SAMPLE_HALLS } from '../src/lib/data/sample-halls';
import { getDistrictOptions, matchesDistrictFilter } from '../src/lib/utils/districts';
import { zonedLocalToUtcIso } from '../src/lib/utils/timezone';
import { validateBookingBusinessRules } from '../src/lib/validation/booking-schema';
import { complianceStore } from '../src/lib/services/compliance-store';
import {
  calculateBookingFeeSummary,
  LEGAL_DOCUMENTS,
  OPEN_SOURCE_PACKAGES,
} from '../src/lib/config/compliance-config';
import { generateRecurringDates } from '../src/lib/utils/recurrence';
import {
  createRecurringBookingApplication,
  checkRecurringSeriesConflicts,
  approveRecurringSeries,
} from '../src/lib/services/recurring-booking-store';
import {
  createMultiBookingApplication,
  approveMultiBookingGroupAtomically,
  listMultiBookingGroupsForUser,
} from '../src/lib/services/multi-booking-store';
import {
  listEventDocumentRequirements,
  saveEventDocumentRequirements,
  getBookingDocumentsWithStatus,
  verifyBookingDocument,
  attachReplacementDocument,
} from '../src/lib/services/document-verification-service';
import {
  saveApprovalWorkflowStages,
  getBookingApprovalProgress,
  reviewBookingStage,
  listPendingReviewsForReviewer,
} from '../src/lib/services/approval-workflow-service';
import {
  createBookingAmendmentRequest,
  approveBookingAmendment,
  rejectBookingAmendment,
} from '../src/lib/services/amendment-store';
import { getBookingById } from '../src/lib/services/booking-store';
import {
  getDepositTrackingSummary,
  recordDepositReturn,
} from '../src/lib/services/deposit-service';
import { createDamageReport } from '../src/lib/services/damage-report-store';
import {
  triggerEmergencyClosure,
  getEmergencyClosureImpactForBooking,
  submitClosureRebookingRequest,
} from '../src/lib/services/emergency-closure-service';
import {
  getVenueAccessForHall,
  upsertVenueAccessForHall,
  getVenueAccessForAuthorizedBooking,
} from '../src/lib/services/venue-access-service';
import {
  buildEventSetupSheetData,
  generatePrintableSetupSheetHtml,
} from '../src/lib/services/setup-sheet-service';
import {
  getOrInitChecklistForBooking,
  updateChecklistItem,
  addCustomChecklistItem,
  computeChecklistSummary,
} from '../src/lib/services/operational-checklist-service';
import {
  buildGoogleCalendarUrl,
  buildOutlookCalendarUrl,
  generateIcsContent,
} from '../src/lib/utils/calendar-export';
import {
  getEffectiveHallAccessibility,
  matchesAccessibilityNeeds,
} from '../src/lib/utils/accessibility';
import {
  STATUS_NOTICES,
  PAYMENT_INSTRUCTIONS,
  translateVenuePolicy,
} from '../src/lib/i18n/notices';
import {
  buildBookingEmailContent,
  sendBookingNotificationEmail,
  sendAdminNewBookingNoticeEmail,
} from '../src/lib/services/email-service';
import { getOutboxRecordForTests } from '../src/lib/services/notification-outbox';
import {
  updateDataRetentionPolicy,
  evaluateBookingRetention,
  executeRetentionAction,
} from '../src/lib/services/data-retention-service';
import { buildServiceStatusReportFromSignals } from '../src/lib/services/service-status';
import {
  buildBookingPassData,
  generateBookingPassQrSvg,
  generatePrintableBookingPassHtml,
} from '../src/lib/services/booking-pass-service';
import { parseBookingReferenceOrQr } from '../src/lib/services/checkin-store';
import {
  joinWaitlist,
  notifyNextWaitlistForOpenedSlot,
  claimWaitlistSlot,
} from '../src/lib/services/waitlist-store';
import {
  getDamageReportsForUser,
} from '../src/lib/services/damage-report-store';
import {
  createSupportTicket,
  respondToSupportTicket,
  getSupportTicketsForUser,
} from '../src/lib/services/support-store';
import {
  buildEventReminderEmailContent,
  processDueEventReminders,
  updateBookingNotificationPreferences,
} from '../src/lib/services/reminder-service';

async function runVerification() {
  console.log('=== RUNNING CIVICSPACES SYSTEM VERIFICATION ===\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, testName) {
    if (condition) {
      console.log(`✓ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`✗ FAIL: ${testName}`);
      failed++;
    }
  }

  // 1. Verify Sample Community Halls catalog
  assert(SAMPLE_HALLS.length === 138, 'Should have 138 community halls in development sample catalog (including 125 Karnataka halls)');
  assert(
    SAMPLE_HALLS.filter((h) => h.address.includes('Karnataka')).length === 125,
    'Catalog should include 125 Karnataka community halls across districts'
  );
  const districtOptions = getDistrictOptions(SAMPLE_HALLS);
  const karnatakaOptions = districtOptions.filter((d) => d.isKarnataka);
  assert(
    karnatakaOptions.length >= 30 && karnatakaOptions.every((d) => d.count >= 2),
    'Every Karnataka district/city option should have at least 2 halls'
  );
  assert(
    SAMPLE_HALLS.filter((h) => matchesDistrictFilter(h, 'Dakshina Kannada')).length >= 3 &&
      SAMPLE_HALLS.filter((h) => matchesDistrictFilter(h, 'Kodagu')).length >= 3 &&
      SAMPLE_HALLS.filter((h) => matchesDistrictFilter(h, 'Vijayanagara')).length >= 3,
    'Search by district matches official Karnataka district aliases (Dakshina Kannada, Kodagu, Vijayanagara)'
  );
  const babarRoad = SAMPLE_HALLS.find((h) => h.id === 'hall-ndmc-babar-01');
  assert(
    babarRoad && babarRoad.capacity === 225 && babarRoad.address.includes('110001'),
    'Babar Road NDMC Community Centre capacity should be 225 with Delhi 110001 PIN'
  );

  // 2. Test Availability Engine: Approved Booking Conflict
  const slotConflictCheck = await checkSlotAvailability(
    'hall-ndmc-babar-01',
    new Date('2026-11-20T15:00:00Z'),
    new Date('2026-11-20T18:00:00Z')
  );
  assert(
    slotConflictCheck.isAvailable === false,
    'Slot overlapping an APPROVED booking must be reported as unavailable'
  );
  assert(
    slotConflictCheck.conflictingBookings.length > 0,
    'Conflict must list the approved booking record'
  );

  // 3. Test Availability Engine: Maintenance Window Conflict
  const maintConflictCheck = await checkSlotAvailability(
    'hall-ndmc-babar-01',
    new Date('2026-11-19T08:00:00Z'),
    new Date('2026-11-19T11:00:00Z')
  );
  assert(
    maintConflictCheck.isAvailable === false,
    'Slot overlapping a SCHEDULED MAINTENANCE window must be reported as unavailable'
  );

  // 4. Test Core Domain Rule: Pending Requests DO NOT block availability
  const pendingCheck = await checkSlotAvailability(
    'hall-ndmc-babar-01',
    new Date('2026-11-28T11:00:00Z'),
    new Date('2026-11-28T14:00:00Z')
  );
  assert(
    pendingCheck.isAvailable === true,
    'Pending booking request must NOT block slot availability'
  );

  // 5. Test Open Available Slot
  const openSlotCheck = await checkSlotAvailability(
    'hall-ndmc-babar-01',
    new Date('2026-11-29T10:00:00Z'),
    new Date('2026-11-29T14:00:00Z')
  );
  assert(
    openSlotCheck.isAvailable === true,
    'Completely unreserved slot must report as available'
  );

  // 6. Test Timezone Conversion (IST Asia/Kolkata -> UTC) & Business Rule Validation
  const istConverted = zonedLocalToUtcIso('2026-12-10', '13:00', 'Asia/Kolkata');
  assert(
    istConverted === '2026-12-10T07:30:00.000Z',
    'Local 13:00 Asia/Kolkata converts accurately to 07:30:00Z UTC'
  );

  const overCapacityViolations = validateBookingBusinessRules(
    {
      hallId: 'hall-blr-sevasadan-05',
      requesterName: 'Test Organizer',
      requesterEmail: 'test@example.org',
      requesterPhone: '+91 98110 11111',
      eventName: 'Oversized Assembly',
      eventType: 'Community Meeting',
      expectedAttendees: 999,
      bookingDate: '2026-12-10',
      startTime: '10:00',
      endTime: '12:00',
      agreeToTerms: true,
    },
    SAMPLE_HALLS.find((h) => h.id === 'hall-blr-sevasadan-05') || null,
    { allowPastDatesForTests: true }
  );
  assert(
    overCapacityViolations.some((v) => v.field === 'expectedAttendees'),
    'Business rule validation rejects attendance exceeding hall capacity'
  );

  // 7. Test Booking Request Creation
  const newRequest = await createBookingRequest(
    {
      hallId: 'hall-ihc-stein-02',
      requesterName: 'Rohan Deshpande',
      requesterEmail: 'rohan@civic.example',
      requesterPhone: '+91 98110 99999',
      requesterOrg: 'Delhi Urban Design Forum',
      eventName: 'Sustainable Cities Public Dialogue',
      eventType: 'Community Meeting',
      expectedAttendees: 180,
      bookingDate: '2026-12-05',
      startTime: '10:00',
      endTime: '14:00',
      specialRequests: 'Interpretation booths requested',
      agreeToTerms: true,
    },
    'user-123'
  );

  assert(newRequest.id && newRequest.id.startsWith('bkg-'), 'New booking ID should be generated');
  assert(newRequest.status === 'PENDING', 'New booking request must strictly be in PENDING status');
  assert(newRequest.referenceNumber.startsWith('REQ-'), 'Reference number should follow format REQ-YYYY-XXXX');

  // 8. Test Owner Pending Cancellation Rules
  const wrongOwnerCancel = await cancelOwnPendingBooking(newRequest.id, 'other-user', 'other@example.org');
  assert(
    wrongOwnerCancel.success === false && wrongOwnerCancel.statusCode === 403,
    'Non-owner cannot cancel another user booking request'
  );

  const ownerCancel = await cancelOwnPendingBooking(newRequest.id, 'user-123', 'rohan@civic.example', 'Schedule moved');
  assert(
    ownerCancel.success === true && ownerCancel.booking?.status === 'CANCELLED',
    'Authenticated owner can cancel their own PENDING booking request'
  );

  // 9. Test Concurrency & Overlap Protection on Approval
  const req1 = await createBookingRequest({
    hallId: 'hall-blr-sevasadan-05',
    requesterName: 'Kavita Rao',
    requesterEmail: 'kavita@civic.example',
    requesterPhone: '+91 98450 12345',
    eventName: 'Carnatic Vocal Concert',
    eventType: 'Performance / Rehearsal',
    expectedAttendees: 120,
    bookingDate: '2026-12-10',
    startTime: '13:00',
    endTime: '17:00',
    agreeToTerms: true,
  });

  const req2 = await createBookingRequest({
    hallId: 'hall-blr-sevasadan-05',
    requesterName: 'Suresh Menon',
    requesterEmail: 'suresh@civic.example',
    requesterPhone: '+91 98451 54321',
    eventName: 'Classical Dance Rehearsal',
    eventType: 'Performance / Rehearsal',
    expectedAttendees: 80,
    bookingDate: '2026-12-10',
    startTime: '14:00',
    endTime: '16:00',
    agreeToTerms: true,
  });

  const approveReq1Result = await approveBookingWithConcurrencyCheck(
    req1.id,
    'admin@civic.example',
    'Approved - space available'
  );
  assert(
    approveReq1Result.success === true && approveReq1Result.booking?.status === 'APPROVED',
    'First pending request should approve successfully'
  );

  const approveReq2Result = await approveBookingWithConcurrencyCheck(
    req2.id,
    'admin@civic.example',
    'Attempting approval'
  );
  assert(
    approveReq2Result.success === false,
    'Server must reject approval of an overlapping booking request'
  );
  assert(
    approveReq2Result.conflictBookings && approveReq2Result.conflictBookings.length > 0,
    'Rejection payload must specify the conflicting approved booking'
  );

  // 10. Availability check reflects the newly approved booking (13:00-17:00 IST = 07:30-11:30Z)
  const sevaSadanAvailability = await checkSlotAvailability(
    'hall-blr-sevasadan-05',
    new Date('2026-12-10T08:30:00Z'),
    new Date('2026-12-10T09:30:00Z')
  );
  assert(
    sevaSadanAvailability.isAvailable === false,
    'Slot approved during test must now be unavailable for public booking'
  );

  // 11. Day Schedule breakdown verification
  const daySchedule = await getDaySchedule('hall-ndmc-babar-01', '2026-11-20');
  assert(
    daySchedule.length > 0,
    'Day schedule breakdown should return hourly slots for operating hours'
  );
  const bookedSlot = daySchedule.find((s) => s.conflictReason === 'APPROVED_BOOKING');
  assert(
    bookedSlot !== undefined,
    'Day schedule should indicate confirmed booked slots'
  );

  // 12. Administrator Experience: Rejecting a booking request
  const rejectedResult = await rejectBooking(
    req2.id,
    'admin@civic.example',
    'Cannot accommodate due to overlapping confirmed booking'
  );
  assert(
    rejectedResult.success === true && rejectedResult.booking?.status === 'REJECTED',
    'Administrator must be able to reject a request with an explicit reason'
  );
  assert(
    rejectedResult.booking?.decisionNotes?.includes('overlapping'),
    'Rejection decision notes must be recorded'
  );

  // 13. Administrator Experience: Dashboard Summary & Hall Utilization
  const dashboardSummary = await getAdminDashboardSummary();
  assert(
    dashboardSummary.pendingCount >= 0,
    'Admin dashboard summary must calculate pending request count'
  );
  assert(
    dashboardSummary.approvedCount >= 1,
    'Admin dashboard summary must calculate approved booking count'
  );
  assert(
    dashboardSummary.hallUtilization.length >= 15,
    'Admin dashboard summary must calculate utilization metrics for all facilities'
  );
  assert(
    typeof dashboardSummary.hallUtilization[0].utilizationRate === 'number',
    'Hall utilization percentage must be computed numerically'
  );

  // 14. Hall Management: Create, Update, Archive & Audit Recording
  const createdFacility = await createHall(
    {
      name: 'Nehru Memorial Town Hall Kochi',
      tagline: 'Heritage municipal town hall in Mattancherry',
      description: 'Historic public gathering venue managed by Kochi Municipal Corporation.',
      capacity: 1000,
      hourlyRate: 1500,
      location: 'Mattancherry, Kochi',
      address: 'Town Hall Rd, Koovapadam, Mattancherry, Kochi, Kerala 682002',
      neighborhood: 'Kochi',
      amenities: ['Main Hall', 'Audio System', 'Dining Area'],
      images: [{ url: 'https://images.unsplash.com/photo-1517457373958-b7bdd4587205', alt: 'Nehru Memorial Town Hall' }],
      operatingHours: { open: '08:00', close: '22:00', days: 'Monday - Sunday' },
    },
    { email: 'admin@civic.example' }
  );
  assert(createdFacility.id && createdFacility.slug === 'nehru-memorial-town-hall-kochi', 'Hall slug and ID generated');

  const updatedFacility = await updateHall(createdFacility.id, { capacity: 1100 }, { email: 'admin@civic.example' });
  assert(updatedFacility && updatedFacility.capacity === 1100, 'Facility capacity updated to 1100');

  const archivedFacility = await archiveHall(createdFacility.id, true, { email: 'admin@civic.example' });
  assert(archivedFacility && archivedFacility.isActive === false, 'Archiving facility sets isActive to false');

  const publicHallsAfterArchive = await getAllHalls();
  assert(
    !publicHallsAfterArchive.some((h) => h.id === createdFacility.id),
    'Archived facility must be excluded from public active listings'
  );

  const adminHallsAfterArchive = await getAllHallsAdmin(true);
  assert(
    adminHallsAfterArchive.some((h) => h.id === createdFacility.id),
    'Archived facility must remain visible in administrative management view'
  );

  // 15. Maintenance Scheduling & Cancellation
  const conflictMaintenance = await createMaintenanceWindow(
    {
      hallId: 'hall-ndmc-babar-01',
      title: 'Emergency Electrical Panel Upgrade',
      reason: 'Upgrade main breaker',
      startTime: '2026-11-20T16:00:00Z',
      endTime: '2026-11-20T19:00:00Z',
    },
    { email: 'admin@civic.example' }
  );
  assert(
    conflictMaintenance.success === false && (conflictMaintenance.conflicts?.length || 0) > 0,
    'Maintenance window overlapping an APPROVED booking must be rejected with conflict details'
  );

  const validMaintenance = await createMaintenanceWindow(
    {
      hallId: 'hall-ndmc-babar-01',
      title: 'Early Morning Fire Alarm Testing',
      reason: 'Annual sensor calibration',
      startTime: '2026-12-15T05:00:00Z',
      endTime: '2026-12-15T07:30:00Z',
    },
    { email: 'admin@civic.example' }
  );
  assert(validMaintenance.success === true, 'Non-conflicting maintenance window must be scheduled successfully');

  const checkMaintSlot = await checkSlotAvailability(
    'hall-ndmc-babar-01',
    new Date('2026-12-15T06:00:00Z'),
    new Date('2026-12-15T07:00:00Z')
  );
  assert(checkMaintSlot.isAvailable === false, 'Scheduled maintenance window blocks slot availability');

  const cancelResult = await cancelMaintenanceWindow(
    validMaintenance.maintenance.id,
    'Calibration finished ahead of schedule',
    { email: 'admin@civic.example' }
  );
  assert(cancelResult.success === true && cancelResult.maintenance?.status === 'CANCELLED', 'Maintenance window marked CANCELLED');

  const checkRestoredSlot = await checkSlotAvailability(
    'hall-ndmc-babar-01',
    new Date('2026-12-15T06:00:00Z'),
    new Date('2026-12-15T07:00:00Z')
  );
  assert(checkRestoredSlot.isAvailable === true, 'Cancelling maintenance window immediately unblocks slot availability');

  // 16. Audit Log verification
  const hallAuditEvents = await getAuditEvents({ entityType: 'Hall' });
  assert(
    hallAuditEvents.some((e) => e.action === 'ARCHIVE_HALL' && e.entityId === createdFacility.id),
    'Audit events record hall administrative changes with filtering support'
  );

  // 17. Compliance Suite & Payment Fee Summary verification
  assert(
    LEGAL_DOCUMENTS.length === 15,
    'All 15 compliance and legal policy documents should be registered'
  );
  assert(
    OPEN_SOURCE_PACKAGES.length >= 15,
    'Open-source licence inventory should document project dependencies'
  );

  const feeSummary = calculateBookingFeeSummary(2000, '10:00', '14:00');
  assert(
    feeSummary &&
      feeSummary.durationHours === 4 &&
      feeSummary.baseRentalFee === 8000 &&
      feeSummary.securityDeposit === 2000 &&
      feeSummary.estimatedTotalDueOnApproval === 10000,
    'Payment & Subscription Terms fee calculator computes rental and 25% refundable deposit accurately'
  );

  // 18. Consent Receipt & GDPR Data Export & Art. 17 PII Anonymization
  const consentReceipt = await complianceStore.recordConsent({
    subjectEmail: 'kavita@civic.example',
    consentType: 'MARKETING_EMAIL',
    granted: true,
    policyVersion: '2026.1',
    source: 'domain_test',
    legalBasis: 'GDPR Art. 6(1)(a)',
  });
  assert(consentReceipt.id && consentReceipt.granted === true, 'Consent receipt recorded');

  const exportedData = await complianceStore.exportPersonalData({
    email: 'kavita@civic.example',
  });
  assert(
    exportedData.bookings.length >= 1 && exportedData.consentHistory.length >= 1,
    'GDPR Art. 15/20 data export bundles bookings and consent receipts for data subject'
  );

  const deletionResult = await complianceStore.createDeletionRequest({
    requesterEmail: 'kavita@civic.example',
    bookingReference: req1.referenceNumber,
    scope: 'BOOKING_PII',
    reason: 'Verification test erasure',
    executeImmediately: true,
  });
  assert(
    deletionResult.status === 'COMPLETED' && deletionResult.anonymizedRecordsCount >= 1,
    'GDPR Art. 17 self-service erasure anonymizes booking PII immediately when verified'
  );

  // 19. 72-Hour Data Breach Incident Workflow
  const incident = await complianceStore.createBreachIncident({
    title: 'Verification Drill Incident',
    severity: 'MEDIUM',
    affectedDataCategories: ['Email'],
    estimatedAffectedSubjects: 2,
    summary: 'Simulated verification breach incident for 72h SLA calculation',
    containmentActions: 'Session revoked and rotated',
    reportedBy: 'admin@civic.example',
  });
  const deadlineDiffHours =
    (new Date(incident.notificationDeadlineAt).getTime() -
      new Date(incident.detectedAt).getTime()) /
    (1000 * 60 * 60);
  assert(
    Math.round(deadlineDiffHours) === 72 && incident.status === 'DETECTED',
    'Breach incident sets exact 72-hour GDPR Art. 33 notification deadline'
  );

  const updatedIncident = await complianceStore.updateBreachIncident({
    incidentId: incident.id,
    status: 'NOTIFIED_AUTHORITY',
    adminEmail: 'admin@civic.example',
  });
  assert(
    updatedIncident &&
      updatedIncident.status === 'NOTIFIED_AUTHORITY' &&
      Boolean(updatedIncident.authorityNotifiedAt),
    'Updating breach incident to NOTIFIED_AUTHORITY records notification timestamp'
  );

  // 20. Recurring Bookings: Date Generation, Per-Date Conflict Check, and Approval Blocking
  const weeklyDates = generateRecurringDates('2027-01-04', 'WEEKLY', 3);
  assert(
    weeklyDates.join(',') === '2027-01-04,2027-01-11,2027-01-18',
    'Weekly recurrence generates exact 7-day intervals'
  );
  const monthlyClamped = generateRecurringDates('2027-01-31', 'MONTHLY', 3);
  assert(
    monthlyClamped.join(',') === '2027-01-31,2027-02-28,2027-03-31',
    'Monthly recurrence clamps end-of-month dates accurately'
  );

  const recurringSeries = await createRecurringBookingApplication(
    {
      hallId: 'hall-ndmc-babar-01',
      requesterName: 'Neighborhood Civic Group',
      requesterEmail: 'group@civic.example',
      requesterPhone: '9811100222',
      requesterOrg: 'Ward 4 Residents Association',
      eventName: 'Weekly Community Sync',
      eventType: 'Community Meeting',
      expectedAttendees: 40,
      frequency: 'WEEKLY',
      startDate: '2026-12-21',
      startTime: '10:00',
      endTime: '12:00',
      occurrences: 3,
      agreeToTerms: true,
    },
    { allowPastDatesForTests: true }
  );
  assert(
    recurringSeries.seriesReference.startsWith('REC-') && recurringSeries.items.length === 3,
    'Recurring booking series creates REC- reference and 3 child occurrence bookings'
  );

  // Create and approve a conflicting booking on the 2nd occurrence date (2026-12-28)
  const conflictingSingle = await createBookingRequest({
    hallId: 'hall-ndmc-babar-01',
    requesterName: 'Other Event',
    requesterEmail: 'other@civic.example',
    requesterPhone: '9811100333',
    eventName: 'Annual Ward Assembly',
    eventType: 'Community Meeting',
    expectedAttendees: 60,
    bookingDate: '2026-12-28',
    startTime: '11:00',
    endTime: '13:00',
    agreeToTerms: true,
    allowDuplicateBooking: true,
    equipmentRequests: [],
    documents: [],
  });
  await approveBookingWithConcurrencyCheck(
    conflictingSingle.id,
    'admin@civic.example',
    'Approved single event'
  );

  const conflictReport = await checkRecurringSeriesConflicts(recurringSeries.id);
  assert(
    conflictReport &&
      conflictReport.hasConflicts === true &&
      conflictReport.conflictingPendingCount === 1 &&
      conflictReport.conflicts[1].bookingDate === '2026-12-28' &&
      conflictReport.conflicts[1].isAvailable === false,
    'Staff conflict check identifies exact conflicting date in recurring series'
  );

  const strictApprove = await approveRecurringSeries({
    seriesId: recurringSeries.id,
    actorEmail: 'admin@civic.example',
    skipConflicts: false,
  });
  assert(
    strictApprove.success === false &&
      strictApprove.conflictingDates &&
      strictApprove.conflictingDates.length === 1,
    'Full-series approval is blocked when any requested date has a conflict'
  );

  const partialApprove = await approveRecurringSeries({
    seriesId: recurringSeries.id,
    actorEmail: 'admin@civic.example',
    skipConflicts: true,
  });
  assert(
    partialApprove.success === true &&
      partialApprove.approvedDates.length === 2 &&
      partialApprove.skippedDates.length === 1,
    'Approve-available-only mode approves 2 clear dates and skips 1 conflicting date'
  );

  // 21. Booking Amendments: Post-Approval Changes, Revised Price, and Staff Approval Gate
  const amendBaseBooking = await createBookingRequest({
    hallId: 'hall-ndmc-babar-01',
    requesterName: 'Amendment Test User',
    requesterEmail: 'amend@civic.example',
    requesterPhone: '9811100444',
    eventName: 'Civic Town Hall',
    eventType: 'Community Meeting',
    expectedAttendees: 50,
    bookingDate: '2027-02-15',
    startTime: '10:00',
    endTime: '12:00',
    agreeToTerms: true,
    allowDuplicateBooking: true,
    equipmentRequests: [],
    documents: [],
  });

  const unapprovedAmendAttempt = await createBookingAmendmentRequest(
    {
      bookingId: amendBaseBooking.id,
      requesterEmail: 'amend@civic.example',
      reason: 'Need extra hour',
      requestedDate: '2027-02-15',
      requestedStartTime: '10:00',
      requestedEndTime: '13:00',
      requestedAttendees: 60,
    },
    { allowPastDatesForTests: true }
  );
  assert(
    unapprovedAmendAttempt.success === false,
    'Cannot request amendment before booking is approved'
  );

  await approveBookingWithConcurrencyCheck(
    amendBaseBooking.id,
    'admin@civic.example',
    'Approved for town hall'
  );

  const amendReq = await createBookingAmendmentRequest(
    {
      bookingId: amendBaseBooking.id,
      requesterEmail: 'amend@civic.example',
      reason: 'Adding 1 hour, 20 guests, classroom setup, and tables',
      requestedDate: '2027-02-15',
      requestedStartTime: '10:00',
      requestedEndTime: '13:00',
      requestedAttendees: 70,
      requestedRoomLayout: 'CLASSROOM',
      requestedEquipment: [{ id: 'tables', quantity: 5 }],
    },
    { allowPastDatesForTests: true }
  );
  assert(
    amendReq.success === true &&
      amendReq.amendment &&
      amendReq.amendment.status === 'PENDING' &&
      amendReq.amendment.revisedEstimatedTotal > amendReq.amendment.originalEstimatedTotal &&
      amendReq.amendment.priceDifference > 0,
    'Approved booking amendment calculates higher revised price and stays PENDING'
  );

  const beforeApprovalBooking = await getBookingById(amendBaseBooking.id);
  assert(
    beforeApprovalBooking && beforeApprovalBooking.expectedAttendees === 50,
    'Original booking remains unchanged until staff approves amendment'
  );

  const amendApproved = await approveBookingAmendment({
    amendmentId: amendReq.amendment.id,
    actorEmail: 'admin@civic.example',
    decisionNotes: 'Approved revised schedule and setup',
  });
  assert(
    amendApproved.success === true &&
      amendApproved.amendment?.status === 'APPROVED' &&
      amendApproved.booking?.expectedAttendees === 70 &&
      amendApproved.booking?.specialRequests?.includes('CLASSROOM'),
    'Staff approval applies amended times, attendance, and setup to the booking'
  );

  const secondAmend = await createBookingAmendmentRequest(
    {
      bookingId: amendBaseBooking.id,
      requesterEmail: 'amend@civic.example',
      reason: 'Extend further to 15:00',
      requestedDate: '2027-02-15',
      requestedStartTime: '10:00',
      requestedEndTime: '15:00',
      requestedAttendees: 80,
    },
    { allowPastDatesForTests: true }
  );
  const amendRejected = await rejectBookingAmendment({
    amendmentId: secondAmend.amendment.id,
    actorEmail: 'admin@civic.example',
    decisionNotes: 'Staff unavailable for extended hours',
  });
  const afterRejectBooking = await getBookingById(amendBaseBooking.id);
  assert(
    amendRejected.success === true &&
      amendRejected.amendment?.status === 'REJECTED' &&
      afterRejectBooking?.expectedAttendees === 70,
    'Declining an amendment leaves the booking unchanged'
  );

  // 22. Refundable Deposit Tracking: Required Deposit, Deadline, Inspection & Return
  const depositBooking = await createBookingRequest({
    hallId: 'hall-ndmc-babar-01',
    requesterName: 'Deposit Tracker User',
    requesterEmail: 'deposit@civic.example',
    requesterPhone: '9811100555',
    eventName: 'Community Cultural Night',
    eventType: 'Cultural & Heritage Celebration',
    expectedAttendees: 80,
    bookingDate: '2026-11-05',
    startTime: '10:00',
    endTime: '14:00',
    agreeToTerms: true,
    allowDuplicateBooking: true,
    equipmentRequests: [],
    documents: [],
  });
  await approveBookingWithConcurrencyCheck(
    depositBooking.id,
    'admin@civic.example',
    'Approved for cultural night'
  );

  const initialDepositSummary = await getDepositTrackingSummary(depositBooking);
  assert(
    initialDepositSummary.requiredDeposit > 0 &&
      Boolean(initialDepositSummary.paymentDeadline) &&
      initialDepositSummary.refundConditions.length >= 3 &&
      initialDepositSummary.refundStatus === 'NOT_PAID',
    'Deposit tracking summary exposes required deposit, payment deadline, refund conditions, and NOT_PAID status'
  );

  await createDamageReport({
    bookingId: depositBooking.id,
    inspectionStage: 'POST_EVENT',
    inspectionDate: '2027-03-11',
    status: 'PENALTY_ASSESSED',
    damageDescription: 'Minor stage scuffing requiring cleaning',
    repairCost: 200,
    evidence: [],
    inspectorEmail: 'inspector@civic.example',
  });

  const partialReturnAmount = Math.max(0, initialDepositSummary.requiredDeposit - 200);
  const depositReturnRes = await recordDepositReturn({
    bookingId: depositBooking.id,
    returnedAmount: partialReturnAmount,
    returnMethod: 'BANK_TRANSFER',
    referenceCode: 'TXN-DEP-101',
    notes: 'Deducted ₹200 for stage cleaning per inspection report',
    actorEmail: 'admin@civic.example',
  });

  assert(
    depositReturnRes.success === true &&
      depositReturnRes.summary?.refundStatus === 'PARTIALLY_RETURNED' &&
      depositReturnRes.summary?.deductionAmount === 200 &&
      depositReturnRes.summary?.returnedAmount === partialReturnAmount &&
      depositReturnRes.summary?.inspectionStatus === 'PENALTY_ASSESSED',
    'Staff deposit return records partial return, deduction, and inspection status accurately'
  );

  // 23. Emergency Closure Handling: Identify Affected Bookings, Notify, and Rebook
  const emergencyBooking = await createBookingRequest({
    hallId: 'hall-ndmc-babar-01',
    requesterName: 'Emergency Rebook User',
    requesterEmail: 'emergency@civic.example',
    requesterPhone: '9811100666',
    eventName: 'Senior Citizens Meetup',
    eventType: 'Community Meeting',
    expectedAttendees: 60,
    bookingDate: '2027-04-12',
    startTime: '10:00',
    endTime: '13:00',
    agreeToTerms: true,
    allowDuplicateBooking: true,
    equipmentRequests: [],
    documents: [],
  });
  await approveBookingWithConcurrencyCheck(
    emergencyBooking.id,
    'admin@civic.example',
    'Approved before emergency'
  );

  const closureResult = await triggerEmergencyClosure(
    {
      hallId: 'hall-ndmc-babar-01',
      title: 'Water Main Rupture',
      reason: 'Emergency plumbing shutoff for safety.',
      startTime: zonedLocalToUtcIso('2027-04-12', '08:00'),
      endTime: zonedLocalToUtcIso('2027-04-12', '20:00'),
    },
    { id: 'admin-1', email: 'admin@civic.example' }
  );
  assert(
    closureResult.success === true &&
      closureResult.affectedBookings.some((b) => b.id === emergencyBooking.id),
    'Emergency closure activates immediately and identifies affected bookings'
  );

  const closureImpact = await getEmergencyClosureImpactForBooking(emergencyBooking.id);
  assert(
    closureImpact.isClosed === true &&
      Boolean(closureImpact.closure?.title.includes('Water Main Rupture')) &&
      closureImpact.alternativeHalls.length > 0,
    'Affected booking detects emergency closure and lists alternative venues with capacity'
  );

  const altHall = closureImpact.alternativeHalls[0];
  const rebookRes = await submitClosureRebookingRequest(
    {
      bookingId: emergencyBooking.id,
      requesterEmail: 'emergency@civic.example',
      targetHallId: altHall.id,
      requestedDate: '2027-04-12',
      requestedStartTime: '10:00',
      requestedEndTime: '13:00',
      notes: 'Moving to alternative venue due to emergency closure',
    },
    { allowPastDatesForTests: true }
  );
  assert(
    rebookRes.success === true &&
      rebookRes.newBooking &&
      rebookRes.newBooking.hallId === altHall.id &&
      rebookRes.newBooking.status === 'PENDING',
    'Affected user can submit a replacement booking at another venue'
  );

  // 16. Verify Venue Access Instructions (Approved + Relevant Booker Only)
  const accessHall = SAMPLE_HALLS[0];
  const pendingAccessBooking = await createBookingRequest({
    hallId: accessHall.id,
    userId: 'booker-user-1',
    requesterName: 'Kavita Rao',
    requesterEmail: 'kavita.rao@civic.example',
    requesterPhone: '9845012345',
    eventName: 'Community Literacy Drive',
    eventType: 'Workshop',
    expectedAttendees: 40,
    bookingDate: '2027-06-15',
    startTime: '10:00',
    endTime: '13:00',
  });

  // Pending booking must NOT expose venue access instructions even to the owner
  const pendingOwnerCheck = await getVenueAccessForAuthorizedBooking(
    pendingAccessBooking,
    accessHall,
    { userId: 'booker-user-1', userEmail: 'kavita.rao@civic.example' }
  );
  assert(
    pendingOwnerCheck.authorized === false && pendingOwnerCheck.status === 403,
    'Pending booking must not reveal venue access instructions even to its owner'
  );

  // Approve the booking
  const approvedAccessRes = await approveBookingWithConcurrencyCheck(
    pendingAccessBooking.id,
    'admin@civic.example',
    'Approved for community drive'
  );
  const approvedAccessBooking = approvedAccessRes.booking;
  assert(approvedAccessBooking?.status === 'APPROVED', 'Booking approved for venue access test');

  // Unauthenticated / anonymous viewer must be denied
  const anonCheck = await getVenueAccessForAuthorizedBooking(
    approvedAccessBooking,
    accessHall,
    {}
  );
  assert(
    anonCheck.authorized === false && anonCheck.status === 403,
    'Unauthenticated viewer must be denied venue access instructions'
  );

  // Different user must be denied
  const otherUserCheck = await getVenueAccessForAuthorizedBooking(
    approvedAccessBooking,
    accessHall,
    { userId: 'other-user-999', userEmail: 'stranger@civic.example' }
  );
  assert(
    otherUserCheck.authorized === false && otherUserCheck.status === 403,
    'Unrelated user must be denied venue access instructions'
  );

  // Relevant booker (by userId or email) must receive hall-specific instructions & setup window
  const ownerCheck = await getVenueAccessForAuthorizedBooking(
    approvedAccessBooking,
    accessHall,
    { userId: 'booker-user-1', userEmail: 'kavita.rao@civic.example' }
  );
  assert(
    ownerCheck.authorized === true &&
      Boolean(ownerCheck.payload.instructions.arrivalDetails) &&
      Boolean(ownerCheck.payload.instructions.entryInstructions) &&
      Boolean(ownerCheck.payload.instructions.staffContactName) &&
      new Date(ownerCheck.payload.setupOpensAt).getTime() <
        new Date(approvedAccessBooking.startTime).getTime(),
    'Relevant approved booker receives hall-specific arrival, entry, setup times, and staff contact'
  );

  // Admin can customize hall-specific venue access instructions
  await upsertVenueAccessForHall(
    accessHall,
    {
      arrivalDetails: 'Use East Civic Gate B and park in reserved organizer bays 1-4.',
      entryInstructions: 'Collect smart keycard from Guard Booth B using code #7742.',
      setupMinutesBefore: 60,
      teardownMinutesAfter: 45,
      setupNotes: 'Stage risers are stored in the side annex.',
      staffContactName: 'Nandini Sharma',
      staffContactRole: 'Chief Hall Warden',
      staffContactPhone: '+91 80 2294 9900',
      staffContactEmail: 'warden@civicspaces.gov.in',
    },
    { id: 'admin-1', email: 'admin@civic.example' }
  );
  const updatedHallAccess = await getVenueAccessForHall(accessHall);
  assert(
    updatedHallAccess.staffContactName === 'Nandini Sharma' &&
      updatedHallAccess.setupMinutesBefore === 60,
    'Admin update persists custom hall-specific venue access instructions'
  );

  // 17. Verify Event Setup Planning & Printable Staff Setup Sheet
  const setupHall = SAMPLE_HALLS[1] || SAMPLE_HALLS[0];
  const setupBooking = await createBookingRequest({
    hallId: setupHall.id,
    userId: 'setup-user-1',
    requesterName: 'Arjun Mehta',
    requesterEmail: 'arjun.mehta@civic.example',
    requesterPhone: '9845099887',
    eventName: 'Civic Hackathon & Town Hall',
    eventType: 'Civic / Non-profit Workshop',
    expectedAttendees: 45,
    bookingDate: '2027-07-20',
    startTime: '10:00',
    endTime: '14:00',
    roomLayout: 'U_SHAPE',
    setupMinutes: 60,
    cleanupMinutes: 45,
    equipmentRequests: [
      { id: 'tables', quantity: 6 },
      { id: 'chairs', quantity: 40 },
      { id: 'podium', quantity: 1 },
    ],
    specialRequests: 'Need power strips along the east wall.',
  });

  assert(
    setupBooking.roomLayout === 'U_SHAPE' &&
      setupBooking.setupMinutes === 60 &&
      setupBooking.cleanupMinutes === 45 &&
      Array.isArray(setupBooking.equipmentRequests) &&
      setupBooking.equipmentRequests.length === 3,
    'Booking persists room layout, setup/cleanup minutes, and equipment requests'
  );

  const approvedSetupRes = await approveBookingWithConcurrencyCheck(
    setupBooking.id,
    'admin@civic.example',
    'Approved with U-Shape setup'
  );
  const setupSheet = buildEventSetupSheetData(approvedSetupRes.booking, setupHall);
  const setupHtml = generatePrintableSetupSheetHtml(setupSheet);
  assert(
    setupSheet.setupMinutes === 60 &&
      setupSheet.cleanupMinutes === 45 &&
      setupSheet.roomLayoutLabel.includes('U-Shape') &&
      setupSheet.equipmentChecklist.length === 3 &&
      setupHtml.includes('Staff Setup Sheet') &&
      setupHtml.includes('Folding Tables') &&
      setupHtml.includes('window.print()'),
    'Printable staff setup sheet renders layout, setup/cleanup timeline, and equipment checklist'
  );

  // 18. Verify Operational Checklists (Opening, Closing, Cleaning, Safety, Equipment Return)
  const checklistItems = await getOrInitChecklistForBooking(approvedSetupRes.booking);
  const checklistSummary0 = computeChecklistSummary(checklistItems);
  assert(
    checklistSummary0.byCategory.OPENING.total > 0 &&
      checklistSummary0.byCategory.CLOSING.total > 0 &&
      checklistSummary0.byCategory.CLEANING.total > 0 &&
      checklistSummary0.byCategory.SAFETY.total > 0 &&
      checklistSummary0.byCategory.EQUIPMENT_RETURN.total > 0 &&
      checklistItems.some((i) => i.category === 'EQUIPMENT_RETURN' && i.title.includes('tables')),
    'Operational checklist initializes all 5 categories and booking-specific equipment return tasks'
  );

  const firstItem = checklistItems[0];
  const completedItem = await updateChecklistItem(
    approvedSetupRes.booking,
    firstItem.id,
    { isCompleted: true },
    { id: 'staff-1', email: 'caretaker@civic.example' }
  );
  assert(
    completedItem?.isCompleted === true && completedItem?.completedBy === 'caretaker@civic.example',
    'Staff can mark checklist task complete'
  );

  const equipItem = checklistItems.find((i) => i.category === 'EQUIPMENT_RETURN');
  const issueItem = await updateChecklistItem(
    approvedSetupRes.booking,
    equipItem.id,
    { hasIssue: true, issueNotes: 'One folding table leg latch damaged during teardown' },
    { id: 'staff-1', email: 'caretaker@civic.example' }
  );
  assert(
    issueItem?.hasIssue === true &&
      issueItem?.bookingId === approvedSetupRes.booking.id &&
      issueItem?.issueNotes?.includes('folding table'),
    'Staff can note operational issues linked to the booking'
  );

  const customItem = await addCustomChecklistItem(
    approvedSetupRes.booking,
    { category: 'SAFETY', title: 'Verify backup generator transfer switch' },
    { id: 'staff-1', email: 'caretaker@civic.example' }
  );
  assert(
    customItem.category === 'SAFETY' && customItem.bookingId === approvedSetupRes.booking.id,
    'Staff can add custom operational checklist tasks linked to the booking'
  );

  // 19. Verify Booking Calendar Export (Google, Outlook, .ics)
  const calBooking = approvedSetupRes.booking;
  const calAddress = setupHall.address;
  const googleCalUrl = buildGoogleCalendarUrl(calBooking, calAddress);
  const outlookCalUrl = buildOutlookCalendarUrl(calBooking, calAddress);
  const icsText = generateIcsContent(calBooking, calAddress);

  assert(
    googleCalUrl.includes('calendar.google.com/calendar/render') &&
      googleCalUrl.includes('20270720T100000') &&
      googleCalUrl.includes('Asia%2FKolkata') &&
      googleCalUrl.includes(encodeURIComponent(calBooking.referenceNumber)),
    'Google Calendar URL includes local Asia/Kolkata time, venue address, and booking reference'
  );

  const parsedOutlook = new URL(outlookCalUrl);
  assert(
    outlookCalUrl.includes('outlook.live.com/calendar') &&
      (parsedOutlook.searchParams.get('subject') || '').includes(calBooking.referenceNumber) &&
      (parsedOutlook.searchParams.get('location') || '').includes(calAddress) &&
      Boolean(parsedOutlook.searchParams.get('startdt')) &&
      Boolean(parsedOutlook.searchParams.get('enddt')),
    'Outlook Calendar URL includes booking reference and venue address'
  );

  assert(
    icsText.includes('BEGIN:VCALENDAR') &&
      icsText.includes('BEGIN:VEVENT') &&
      icsText.includes(`UID:${calBooking.referenceNumber}@civicspaces.local`) &&
      icsText.includes('STATUS:CONFIRMED') &&
      icsText.includes(calBooking.referenceNumber),
    'ICS calendar file includes valid VEVENT, booking reference, and venue details'
  );

  // 20. Verify Venue Accessibility Details & Filtering
  const sampleAccHall = getEffectiveHallAccessibility(SAMPLE_HALLS[0]);
  assert(
    typeof sampleAccHall.entrances.available === 'boolean' &&
      Boolean(sampleAccHall.entrances.summary) &&
      typeof sampleAccHall.restrooms.available === 'boolean' &&
      typeof sampleAccHall.parking.available === 'boolean' &&
      typeof sampleAccHall.seating.available === 'boolean' &&
      typeof sampleAccHall.assistance.available === 'boolean',
    'Hall exposes structured accessibility details for entrances, restrooms, parking, seating, and assistance'
  );

  const customAccHall = await createHall({
    name: 'Accessible Civic Center',
    description: 'Fully accessible municipal hall with step-free entry and hearing loop.',
    capacity: 120,
    hourlyRate: 450,
    location: 'Indiranagar',
    address: '100 Feet Road, Indiranagar, Bengaluru',
    neighborhood: 'Bengaluru Urban',
    amenities: ['Wheelchair Accessible Entry', 'Parking'],
    accessibility: {
      entrances: { available: true, summary: 'Level entry with automatic doors.' },
      restrooms: { available: false, summary: 'Restroom renovation pending.' },
      parking: { available: true, summary: '4 accessible bays at front gate.' },
      seating: { available: true, summary: '10 wheelchair spaces.' },
      assistance: { available: true, summary: 'Staff & hearing loop available.' },
    },
  });

  assert(
    matchesAccessibilityNeeds(customAccHall, ['entrances', 'parking', 'assistance']) === true &&
      matchesAccessibilityNeeds(customAccHall, ['entrances', 'restrooms']) === false,
    'Accessibility filter matches halls by specific accessibility needs'
  );

  const filteredByAccessibility = await getAllHalls({
    accessibilityNeeds: ['entrances', 'restrooms'],
  });
  assert(
    !filteredByAccessibility.some((h) => h.id === customAccHall.id),
    'getAllHalls excludes halls missing any requested accessibility need'
  );

  // 21. Verify Language Support for Notices (Booking Emails, Status, Payment, Policies)
  const knBooking = await createBookingRequest({
    hallId: accessHall.id,
    userId: 'kn-user-1',
    requesterName: 'Deepak Hegde',
    requesterEmail: 'deepak.hegde@civic.example',
    requesterPhone: '9845054321',
    eventName: 'Kannada Rajyotsava Program',
    eventType: 'Cultural & Heritage Celebration',
    expectedAttendees: 60,
    bookingDate: '2027-08-15',
    startTime: '10:00',
    endTime: '13:00',
    preferredLanguage: 'kn',
  });
  assert(
    knBooking.preferredLanguage === 'kn',
    'Booking persists user preferredLanguage (kn)'
  );

  const knEmail = buildBookingEmailContent('APPROVED', knBooking);
  const enEmail = buildBookingEmailContent('APPROVED', knBooking, undefined, 'en');
  assert(
    knEmail.subject.includes('ಬುಕಿಂಗ್ ವಿನಂತಿ ಅನುಮೋದಿಸಲಾಗಿದೆ') &&
      knEmail.text.includes('ನಮಸ್ಕಾರ') &&
      enEmail.subject.includes('Booking Request Approved'),
    'Booking emails render in the user preferred language (Kannada & English)'
  );

  const knPolicy = translateVenuePolicy('Standard municipal quiet hours apply after 10:00 PM.', 'kn');
  assert(
    STATUS_NOTICES.kn.APPROVED.label.includes('ಅನುಮೋದಿತ') &&
      PAYMENT_INSTRUCTIONS.kn.refundConditions.length === 4 &&
      knPolicy.includes('ರಾತ್ರಿ 10:00'),
    'Status notices, payment instructions, and venue policies translate into Kannada'
  );

  // 22. Verify Data Retention Controls (Policy, Review, Archive, Remove)
  const retentionPolicy = await updateDataRetentionPolicy(
    {
      approvedBookingRetentionDays: 365,
      closedBookingRetentionDays: 90,
      documentRetentionDays: 30,
      autoArchiveEnabled: true,
      policyVersion: '2026.2',
    },
    { id: 'admin-1', email: 'compliance@civic.example' }
  );
  assert(
    retentionPolicy.approvedBookingRetentionDays === 365 &&
      retentionPolicy.documentRetentionDays === 30,
    'Staff can update retention periods for bookings and uploaded documents'
  );

  const oldBooking = await createBookingRequest({
    hallId: accessHall.id,
    userId: 'ret-user-1',
    requesterName: 'Suresh Menon',
    requesterEmail: 'suresh.menon@civic.example',
    requesterPhone: '9845077777',
    eventName: 'Old Neighbourhood Forum',
    eventType: 'Community Meeting',
    expectedAttendees: 30,
    bookingDate: '2025-01-10',
    startTime: '10:00',
    endTime: '12:00',
  });
  oldBooking.createdAt = '2025-01-10T10:00:00Z';
  oldBooking.documents = [
    {
      id: 'doc-ret-1',
      name: 'id-proof.pdf',
      path: 'submissions/id-proof.pdf',
      size: 1024,
      mimeType: 'application/pdf',
    },
  ];

  const evalCandidate = evaluateBookingRetention(
    oldBooking,
    retentionPolicy,
    1,
    new Date('2026-12-14T00:00:00Z')
  );
  assert(
    evalCandidate.bookingDueForRetention === true &&
      evalCandidate.documentsDueForRetention === true,
    'Retention evaluation flags expired booking details and uploaded documents'
  );

  const archiveRes = await executeRetentionAction(
    { bookingId: oldBooking.id, action: 'ARCHIVE', notes: 'Archived per 2026.2 policy' },
    { id: 'admin-1', email: 'compliance@civic.example' }
  );
  assert(
    archiveRes.success === true && archiveRes.candidate.retentionStatus === 'ARCHIVED',
    'Authorized staff can archive booking record per retention policy'
  );

  const removeRes = await executeRetentionAction(
    { bookingId: oldBooking.id, action: 'REMOVE_RECORD', notes: 'Purged PII and documents' },
    { id: 'admin-1', email: 'compliance@civic.example' }
  );
  assert(
    removeRes.success === true &&
      removeRes.candidate.retentionStatus === 'REMOVED' &&
      removeRes.candidate.documentCount === 0 &&
      removeRes.candidate.requesterEmail === 'redacted@retention.local',
    'Authorized staff can remove personal details and uploaded documents per retention policy'
  );

  // 23. Verify Service Status Report & Delay Notices
  const allOkStatus = buildServiceStatusReportFromSignals({
    dbMode: 'LIVE_SUPABASE',
    availabilityQueryOk: true,
    stripeSecretConfigured: true,
    stripeWebhookConfigured: true,
    emailProviderConfigured: true,
    recentEmailFailuresCount: 0,
  });
  assert(
    allOkStatus.overallStatus === 'OPERATIONAL' &&
      allOkStatus.hasDelayRisk === false &&
      allOkStatus.delayNotice === null &&
      allOkStatus.services.length === 4,
    'Service status reports OPERATIONAL across all 4 services when healthy'
  );

  const degradedEmailStatus = buildServiceStatusReportFromSignals({
    dbMode: 'LIVE_SUPABASE',
    availabilityQueryOk: true,
    stripeSecretConfigured: true,
    stripeWebhookConfigured: true,
    emailProviderConfigured: false,
    recentEmailFailuresCount: 0,
  });
  assert(
    degradedEmailStatus.overallStatus === 'DEGRADED' &&
      degradedEmailStatus.hasDelayRisk === true &&
      Boolean(degradedEmailStatus.delayNotice?.includes('delay')) &&
      degradedEmailStatus.services.find((s) => s.id === 'email')?.status === 'DEGRADED',
    'Service status surfaces clear delay notice when email or another service is degraded'
  );

  // 24. Verify QR Code Booking Pass & Staff QR Verification
  const passData = buildBookingPassData(approvedSetupRes.booking, setupHall);
  const passSvg = await generateBookingPassQrSvg(passData.qrPayloadJson);
  const passHtml = generatePrintableBookingPassHtml(passData, passSvg, '/api/bookings/pass.png');

  assert(
    passData.qrPayload.referenceNumber === approvedSetupRes.booking.referenceNumber &&
      passData.qrPayload.venue === setupHall.name &&
      Boolean(passData.qrPayload.eventDate) &&
      Boolean(passData.qrPayload.approvedTime) &&
      !passData.qrPayloadJson.includes(approvedSetupRes.booking.requesterEmail) &&
      !passData.qrPayloadJson.includes(approvedSetupRes.booking.requesterPhone) &&
      !passData.qrPayloadJson.includes('deposit') &&
      !passData.qrPayloadJson.includes('payment'),
    'QR booking pass includes reference, venue, date, and time without private contact or payment details'
  );

  const scannedQr = parseBookingReferenceOrQr(passData.qrPayloadJson);
  assert(
    passSvg.includes('<svg') &&
      passHtml.includes('window.print()') &&
      scannedQr.referenceNumber === approvedSetupRes.booking.referenceNumber &&
      scannedQr.detectedVia === 'QR_CODE',
    'QR booking pass renders printable SVG/HTML and verifies via staff QR scanner'
  );

  // 25. Verify Waitlist with Configurable Response Window & Availability Recheck
  const wlHall = SAMPLE_HALLS[0];
  const wlDate = '2027-09-10';
  const wlBooking = await createBookingRequest({
    hallId: wlHall.id,
    userId: 'wl-holder-1',
    requesterName: 'Holder User',
    requesterEmail: 'holder@civic.example',
    requesterPhone: '9845011111',
    eventName: 'Initial Approved Event',
    eventType: 'Community Meeting',
    expectedAttendees: 40,
    bookingDate: wlDate,
    startTime: '14:00',
    endTime: '17:00',
  });
  await approveBookingWithConcurrencyCheck(wlBooking.id, 'admin@civic.example', 'Approved');

  const wlJoin = await joinWaitlist({
    hallId: wlHall.id,
    userId: 'wl-visitor-1',
    requesterName: 'Waitlist Visitor',
    requesterEmail: 'visitor.wl@civic.example',
    requesterPhone: '9845022222',
    bookingDate: wlDate,
    startTime: '14:00',
    endTime: '17:00',
  });
  assert(
    wlJoin.entry.status === 'WAITING' && wlJoin.position >= 1,
    'Visitor can join waitlist for a booked hall and time slot'
  );

  // While slot is still booked, notifyNextWaitlistForOpenedSlot must NOT notify anyone
  const blockedNotify = await notifyNextWaitlistForOpenedSlot({
    hallId: wlHall.id,
    startTimeIso: zonedLocalToUtcIso(wlDate, '14:00'),
    endTimeIso: zonedLocalToUtcIso(wlDate, '17:00'),
    responseWindowHours: 6,
  });
  assert(
    blockedNotify === null,
    'Waitlist does not notify while slot is still occupied'
  );

  // Release the slot via cancellation, then notify with a configurable 6-hour response window
  await confirmBookingCancellation(
    wlBooking.id,
    'admin@civic.example',
    'Cancelled to open slot'
  );
  const notifiedWl = await notifyNextWaitlistForOpenedSlot({
    hallId: wlHall.id,
    startTimeIso: zonedLocalToUtcIso(wlDate, '14:00'),
    endTimeIso: zonedLocalToUtcIso(wlDate, '17:00'),
    responseWindowHours: 6,
  });
  const windowDiffHours = notifiedWl?.expiresAt && notifiedWl?.notifiedAt
    ? Math.round(
        (new Date(notifiedWl.expiresAt).getTime() - new Date(notifiedWl.notifiedAt).getTime()) /
          (1000 * 60 * 60)
      )
    : 0;
  assert(
    notifiedWl?.status === 'NOTIFIED' && windowDiffHours === 6,
    'When slot opens, waitlist notifies next eligible user with configurable response window'
  );

  // Claiming the waitlist slot rechecks availability and converts to a booking request
  const claimRes = await claimWaitlistSlot({
    waitlistId: notifiedWl.id,
    userId: 'wl-visitor-1',
    requesterEmail: 'visitor.wl@civic.example',
    eventName: 'Claimed Waitlist Event',
  });
  assert(
    claimRes.success === true &&
      claimRes.entry.status === 'CONVERTED' &&
      Boolean(claimRes.referenceNumber),
    'Waitlist claim rechecks availability and creates booking request when slot is open'
  );

  // 26. Verify Before-and-After Inspection Checklists & Access Restriction
  const preReport = await createDamageReport({
    bookingId: approvedSetupRes.booking.id,
    inspectionStage: 'PRE_EVENT',
    inspectionDate: '2027-07-20',
    status: 'NO_DAMAGE',
    cleanlinessRating: 'GOOD',
    equipmentCondition: 'INTACT',
    inspectionChecklist: [
      { id: 'floors', label: 'Main hall floors clean', checked: true },
      { id: 'av_gear', label: 'AV gear intact', checked: true },
    ],
    beforeConditionNotes: 'Hall handed over clean with all 3 equipment items.',
    damageDescription: 'Pre-event baseline inspection passed.',
    repairCost: 0,
    inspectorEmail: 'staff@civic.example',
  });
  assert(
    preReport.success === true &&
      preReport.report?.inspectionStage === 'PRE_EVENT' &&
      preReport.report?.cleanlinessRating === 'GOOD' &&
      preReport.report?.equipmentCondition === 'INTACT' &&
      preReport.report?.inspectionChecklist?.length === 2,
    'Pre-event inspection checklist records cleanliness, equipment condition, and checklist items'
  );

  const ownerReports = await getDamageReportsForUser(
    approvedSetupRes.booking.userId,
    approvedSetupRes.booking.requesterEmail
  );
  const strangerReports = await getDamageReportsForUser(
    'stranger-user-id',
    'stranger@civic.example'
  );
  assert(
    ownerReports.some((r) => r.id === preReport.report.id) &&
      !strangerReports.some((r) => r.id === preReport.report.id),
    'Inspection reports are accessible only to the associated booker and authorized staff'
  );

  // 27. Verify Support Form & Staff Reply Tracking
  const supTicket = await createSupportTicket({
    bookingReference: approvedSetupRes.booking.referenceNumber,
    userId: approvedSetupRes.booking.userId,
    requesterName: approvedSetupRes.booking.requesterName,
    requesterEmail: approvedSetupRes.booking.requesterEmail,
    category: 'ACCESSIBILITY_SETUP',
    subject: 'Confirming stage ramp setup',
    message: 'Can we confirm the portable stage ramp will be ready at 9 AM?',
  });
  assert(
    supTicket.ticketReference.startsWith('SUP-') &&
      supTicket.bookingReference === approvedSetupRes.booking.referenceNumber &&
      supTicket.status === 'OPEN',
    'User can submit a support question linked to their booking reference'
  );

  const repliedTicket = await respondToSupportTicket({
    id: supTicket.id,
    status: 'RESOLVED',
    staffResponse: 'Yes, the stage ramp will be positioned by 8:45 AM.',
    staffEmail: 'support@civic.example',
  });
  const userTickets = await getSupportTicketsForUser(
    approvedSetupRes.booking.userId,
    approvedSetupRes.booking.requesterEmail
  );
  const strangerTickets = await getSupportTicketsForUser('stranger-999', 'other@civic.example');
  assert(
    repliedTicket.status === 'RESOLVED' &&
      Boolean(repliedTicket.staffResponse?.includes('8:45 AM')) &&
      userTickets.some((t) => t.id === supTicket.id) &&
      !strangerTickets.some((t) => t.id === supTicket.id),
    'Staff reply is recorded and support tickets are scoped to the user and staff'
  );

  // 28. Verify Configurable Event Reminders & Notification Preferences
  const remHall = SAMPLE_HALLS[0];
  const remAccess = await getVenueAccessForHall(remHall);
  const remBooking = await createBookingRequest({
    hallId: remHall.id,
    userId: 'rem-user-1',
    requesterName: 'Priya Nair',
    requesterEmail: 'priya.nair@civic.example',
    requesterPhone: '9845066666',
    eventName: 'Annual Civic Summit',
    eventType: 'Educational Seminar',
    expectedAttendees: 80,
    bookingDate: '2027-10-10',
    startTime: '10:00',
    endTime: '14:00',
    roomLayout: 'CLASSROOM',
    setupMinutes: 45,
    cleanupMinutes: 30,
    reminderEnabled: true,
    reminderLeadHours: 48,
  });
  await approveBookingWithConcurrencyCheck(remBooking.id, 'admin@civic.example', 'Approved');

  const remEmail = buildEventReminderEmailContent(remBooking, remHall, remAccess);
  assert(
    remEmail.text.includes(remHall.address) &&
      remEmail.text.includes(remAccess.entryInstructions) &&
      remEmail.text.includes('CLASSROOM') &&
      remEmail.text.includes('Support Contact:') &&
      remEmail.text.includes(remBooking.referenceNumber),
    'Event reminder includes hall address, booking time, access instructions, setup requirements, and support contact'
  );

  // Trigger reminder evaluation 24 hours before event (within user's 48h window)
  const triggerAt = new Date(
    new Date(remBooking.startTime).getTime() - 24 * 60 * 60 * 1000
  );
  const remDispatch = await processDueEventReminders(triggerAt);
  assert(
    remDispatch.processedBookingIds.includes(remBooking.id),
    'Configurable reminder scheduler triggers within user/system lead window'
  );

  const updatedPrefs = await updateBookingNotificationPreferences(
    remBooking,
    { reminderEnabled: false, preferredLanguage: 'kn' },
    'priya.nair@civic.example'
  );
  assert(
    updatedPrefs.reminderEnabled === false && updatedPrefs.preferredLanguage === 'kn',
    'User can update booking notification preferences'
  );

  // 29. Verify Booking Email Guards, Admin Notice Reply-To & Outbox Idempotency
  const guardBooking = await createBookingRequest({
    hallId: accessHall.id,
    userId: 'guard-user-1',
    requesterName: 'Rohan Desai',
    requesterEmail: 'rohan.desai@civic.example',
    requesterPhone: '9845088888',
    eventName: 'Outbox Guard Event',
    eventType: 'Community Meeting',
    expectedAttendees: 25,
    bookingDate: '2027-11-05',
    startTime: '11:00',
    endTime: '13:00',
  });

  const blockedApprovalEmail = await sendBookingNotificationEmail('APPROVED', guardBooking);
  const blockedRejectEmail = await sendBookingNotificationEmail('DECLINED', guardBooking);
  assert(
    blockedApprovalEmail.sent === false &&
      blockedApprovalEmail.reason === 'BOOKING_NOT_APPROVED' &&
      blockedRejectEmail.sent === false &&
      blockedRejectEmail.reason === 'BOOKING_NOT_REJECTED',
    'Approval and rejection emails are strictly blocked unless booking status matches APPROVED / REJECTED'
  );

  await sendAdminNewBookingNoticeEmail(guardBooking, accessHall);
  const adminOutbox = getOutboxRecordForTests(`booking:${guardBooking.id}:RECEIVED_ADMIN`);
  assert(
    Boolean(adminOutbox) &&
      adminOutbox?.recipientEmail === 'vrushijain1008@gmail.com' &&
      adminOutbox?.replyToEmail === 'rohan.desai@civic.example',
    'Admin new-request notice targets admin inbox with customer email as Reply-To in outbox'
  );

  // 28. Verify Automatic Booking Buffer Management
  const bufferHall = await createHall({
    name: 'Buffer Managed Civic Hall',
    description: 'Community hall configured with 30-minute setup and cleaning buffers.',
    capacity: 150,
    hourlyRate: 600,
    location: 'Jayanagar',
    address: '4th Block, Jayanagar, Bengaluru',
    neighborhood: 'Bengaluru Urban',
    setupBufferMinutes: 30,
    cleaningBufferMinutes: 30,
  });

  const bufferCoreBooking = await createBookingRequest({
    hallId: bufferHall.id,
    userId: 'buffer-user-1',
    requesterName: 'Ananya Kulkarni',
    requesterEmail: 'ananya.kulkarni@civic.example',
    requesterPhone: '9845099111',
    eventName: 'Morning Civic Assembly',
    eventType: 'Community Meeting',
    expectedAttendees: 80,
    bookingDate: '2027-12-10',
    startTime: '10:00',
    endTime: '12:00',
  });
  const bufferApproveRes = await approveBookingWithConcurrencyCheck(
    bufferCoreBooking.id,
    'admin@civicspaces.local',
    'Approved with 30m buffers'
  );
  assert(
    bufferApproveRes.success === true,
    'Core 10:00-12:00 booking approves on hall with 30m setup/cleaning buffers'
  );

  const overlapAfterBuffer = await checkSlotAvailability(
    bufferHall.id,
    new Date('2027-12-10T12:15:00+05:30'),
    new Date('2027-12-10T13:30:00+05:30')
  );
  const overlapBeforeBuffer = await checkSlotAvailability(
    bufferHall.id,
    new Date('2027-12-10T08:30:00+05:30'),
    new Date('2027-12-10T09:45:00+05:30')
  );
  const clearAfterBuffer = await checkSlotAvailability(
    bufferHall.id,
    new Date('2027-12-10T12:30:00+05:30'),
    new Date('2027-12-10T14:00:00+05:30')
  );
  assert(
    overlapAfterBuffer.isAvailable === false &&
      overlapBeforeBuffer.isAvailable === false &&
      clearAfterBuffer.isAvailable === true,
    '10:00-12:00 booking with 30m buffers blocks 09:30-12:30 and permits 12:30-14:00'
  );

  const bufferDaySlots = await getDaySchedule(bufferHall.id, '2027-12-10');
  const slot09 = bufferDaySlots.find((s) => s.startTime === '09:00');
  const slot10 = bufferDaySlots.find((s) => s.startTime === '10:00');
  const slot12 = bufferDaySlots.find((s) => s.startTime === '12:00');
  const slot13 = bufferDaySlots.find((s) => s.startTime === '13:00');
  assert(
    slot09?.conflictReason === 'BUFFER_PERIOD' &&
      slot10?.conflictReason === 'APPROVED_BOOKING' &&
      slot12?.conflictReason === 'BUFFER_PERIOD' &&
      slot13?.isAvailable === true,
    'Availability calendar marks 09:00-10:00 and 12:00-13:00 as BUFFER_PERIOD'
  );

  const bufferPendingConflict = await createBookingRequest({
    hallId: bufferHall.id,
    userId: 'buffer-user-2',
    requesterName: 'Vikram Joshi',
    requesterEmail: 'vikram.joshi@civic.example',
    requesterPhone: '9845099222',
    eventName: 'Afternoon Workshop',
    eventType: 'Workshop',
    expectedAttendees: 40,
    bookingDate: '2027-12-10',
    startTime: '12:15',
    endTime: '13:30',
    allowDuplicateBooking: true,
  });
  const blockedBufferApprove = await approveBookingWithConcurrencyCheck(
    bufferPendingConflict.id,
    'admin@civicspaces.local',
    'Should fail buffer conflict'
  );
  assert(
    blockedBufferApprove.success === false,
    'Approval rejects pending booking overlapping an existing approved event buffer period'
  );

  // 29. Verify Multi-Hall Group Booking & Atomic Approval
  const multiHallA = await createHall({
    name: 'Multi-Hall East Wing',
    description: 'East wing auditorium for multi-hall civic summits.',
    capacity: 120,
    hourlyRate: 500,
    location: 'Malleshwaram',
    address: '8th Cross, Malleshwaram, Bengaluru',
    neighborhood: 'Bengaluru Urban',
  });
  const multiHallB = await createHall({
    name: 'Multi-Hall West Annex',
    description: 'West annex seminar hall for multi-hall breakout sessions.',
    capacity: 80,
    hourlyRate: 400,
    location: 'Malleshwaram',
    address: '8th Cross, Malleshwaram, Bengaluru',
    neighborhood: 'Bengaluru Urban',
  });

  const multiGroup = await createMultiBookingApplication({
    requesterName: 'Meera Nair',
    requesterEmail: 'meera.nair@civic.example',
    requesterPhone: '9845077111',
    eventName: 'Civic Youth Summit',
    eventType: 'Civic Conference',
    expectedAttendees: 180,
    agreeToTerms: true,
    userId: 'multi-user-1',
    slots: [
      {
        hallId: multiHallA.id,
        bookingDate: '2027-12-18',
        startTime: '10:00',
        endTime: '13:00',
      },
      {
        hallId: multiHallB.id,
        bookingDate: '2027-12-18',
        startTime: '10:00',
        endTime: '13:00',
      },
    ],
  });

  assert(
    multiGroup.groupReference.startsWith('MBK-') &&
      multiGroup.combinedCapacity === 200 &&
      multiGroup.items.length === 2 &&
      multiGroup.combinedEstimatedTotal > 0,
    'Multi-hall application creates MBK- group reference, combined capacity (200), and combined cost'
  );

  // Create & approve a conflicting booking on Hall B so atomic group approval must fail with 0 partial approvals
  const blockerB = await createBookingRequest({
    hallId: multiHallB.id,
    userId: 'other-user-99',
    requesterName: 'Blocker User',
    requesterEmail: 'blocker@civic.example',
    requesterPhone: '9845077999',
    eventName: 'Conflicting Seminar',
    eventType: 'Workshop',
    expectedAttendees: 30,
    bookingDate: '2027-12-18',
    startTime: '11:00',
    endTime: '12:00',
    allowDuplicateBooking: true,
  });
  await approveBookingWithConcurrencyCheck(blockerB.id, 'admin@civicspaces.local', 'Approved first');

  const atomicFail = await approveMultiBookingGroupAtomically(
    multiGroup.id,
    'admin@civicspaces.local',
    'Should fail atomically'
  );
  const childAAfterFail = await getBookingById(multiGroup.items[0].bookingId);
  assert(
    atomicFail.success === false && childAAfterFail?.status === 'PENDING',
    'Atomic multi-hall approval fails when one hall has a conflict and leaves all group halls PENDING'
  );

  // Create a clear multi-hall group and approve atomically
  const clearGroup = await createMultiBookingApplication({
    requesterName: 'Meera Nair',
    requesterEmail: 'meera.nair@civic.example',
    requesterPhone: '9845077111',
    eventName: 'Civic Cultural Festival',
    eventType: 'Cultural & Heritage Celebration',
    expectedAttendees: 160,
    agreeToTerms: true,
    userId: 'multi-user-1',
    slots: [
      {
        hallId: multiHallA.id,
        bookingDate: '2027-12-20',
        startTime: '10:00',
        endTime: '12:00',
      },
      {
        hallId: multiHallB.id,
        bookingDate: '2027-12-20',
        startTime: '10:00',
        endTime: '12:00',
      },
    ],
  });
  const atomicSuccess = await approveMultiBookingGroupAtomically(
    clearGroup.id,
    'admin@civicspaces.local',
    'Approved atomically'
  );
  const userGroups = await listMultiBookingGroupsForUser('multi-user-1', 'meera.nair@civic.example');
  assert(
    atomicSuccess.success === true &&
      atomicSuccess.group?.status === 'APPROVED' &&
      atomicSuccess.group?.items.every((it) => it.status === 'APPROVED') &&
      userGroups.some((g) => g.groupReference === clearGroup.groupReference),
    'Atomic multi-hall approval approves all halls together and appears in user group bookings'
  );

  // 30. Verify Secure Document Verification & Replacement Workflow
  await saveEventDocumentRequirements(
    [
      {
        eventType: 'Cultural & Heritage Celebration',
        documentName: 'Event Permission Letter',
        description: 'Municipal cultural event permit',
        isRequired: true,
      },
    ],
    'admin@civicspaces.local'
  );
  const culturalReqs = await listEventDocumentRequirements('Cultural & Heritage Celebration');
  assert(
    culturalReqs.length === 1 &&
      culturalReqs[0].documentName === 'Event Permission Letter' &&
      culturalReqs[0].isRequired === true,
    'Administrators can configure required documents by event type'
  );

  const docBooking = await createBookingRequest({
    hallId: multiHallA.id,
    userId: 'doc-user-1',
    requesterName: 'Kavita Rao',
    requesterEmail: 'kavita.rao@civic.example',
    requesterPhone: '9845066111',
    eventName: 'Annual Cultural Showcase',
    eventType: 'Cultural & Heritage Celebration',
    expectedAttendees: 80,
    bookingDate: '2027-12-22',
    startTime: '14:00',
    endTime: '17:00',
    documents: [
      {
        id: 'doc-test-1',
        name: 'permission-letter.pdf',
        path: 'submissions/doc-test-1-permission-letter.pdf',
        size: 102400,
        mimeType: 'application/pdf',
      },
    ],
  });

  const initialDocs = await getBookingDocumentsWithStatus(docBooking.id);
  assert(
    initialDocs.length === 1 && initialDocs[0].verificationStatus === 'PENDING_REVIEW',
    'Uploaded booking documents start in PENDING_REVIEW verification status'
  );

  const rejectDocRes = await verifyBookingDocument({
    bookingId: docBooking.id,
    documentId: 'doc-test-1',
    decision: 'REJECTED_REPLACEMENT_REQUIRED',
    reason: 'Signature stamp is illegible',
    actorEmail: 'admin@civicspaces.local',
  });
  const afterRejectDocs = await getBookingDocumentsWithStatus(docBooking.id);
  assert(
    rejectDocRes.success === true &&
      afterRejectDocs[0]?.verificationStatus === 'REJECTED_REPLACEMENT_REQUIRED' &&
      afterRejectDocs[0]?.rejectionReason === 'Signature stamp is illegible',
    'Admin can reject a document with a reason requesting replacement'
  );

  const replacementDoc = await attachReplacementDocument({
    bookingId: docBooking.id,
    actorEmail: 'kavita.rao@civic.example',
    document: {
      id: 'doc-test-2',
      name: 'permission-letter-signed.pdf',
      path: 'submissions/doc-test-2-permission-letter-signed.pdf',
      size: 112000,
      mimeType: 'application/pdf',
      requirementLabel: 'Event Permission Letter',
    },
  });
  const approveDocRes = await verifyBookingDocument({
    bookingId: docBooking.id,
    documentId: replacementDoc.id,
    decision: 'VERIFIED',
    actorEmail: 'admin@civicspaces.local',
  });
  assert(
    approveDocRes.success === true &&
      approveDocRes.document?.verificationStatus === 'VERIFIED',
    'Customer can upload a replacement document and admin can verify it'
  );

  // 31. Verify Configurable Multi-Stage Approval Workflows
  await saveApprovalWorkflowStages(
    [
      {
        name: 'Facility Staff Review',
        description: 'Verify hall readiness and setup requirements.',
        allowedRoles: ['STAFF', 'ADMIN'],
        reviewerEmails: ['staff.reviewer@civic.example'],
      },
      {
        name: 'Municipal Admin Final Approval',
        description: 'Final schedule & policy sign-off.',
        allowedRoles: ['ADMIN'],
        reviewerEmails: ['admin.final@civic.example'],
      },
    ],
    'admin@civicspaces.local'
  );

  const wfBooking = await createBookingRequest({
    hallId: multiHallA.id,
    userId: 'wf-user-1',
    requesterName: 'Suresh Shetty',
    requesterEmail: 'suresh.shetty@civic.example',
    requesterPhone: '9845055111',
    eventName: 'Multi-Stage Workflow Event',
    eventType: 'Community Meeting',
    expectedAttendees: 60,
    bookingDate: '2027-12-26',
    startTime: '10:00',
    endTime: '12:00',
  });

  const stage1StaffUser = {
    id: 'staff-rev-1',
    email: 'staff.reviewer@civic.example',
    role: 'STAFF',
    assignedHallIds: [multiHallA.id],
  };
  const unauthorizedStaffUser = {
    id: 'staff-rev-2',
    email: 'other.staff@civic.example',
    role: 'STAFF',
    assignedHallIds: [multiHallA.id],
  };
  const stage2AdminUser = {
    id: 'admin-rev-1',
    email: 'admin.final@civic.example',
    role: 'ADMIN',
    assignedHallIds: [],
  };

  const unauthReview = await reviewBookingStage({
    bookingId: wfBooking.id,
    decision: 'APPROVED',
    decisionNotes: 'Unauthorized attempt',
    user: unauthorizedStaffUser,
  });
  assert(
    unauthReview.success === false && unauthReview.statusCode === 403,
    'Unauthorized reviewer is blocked (403) from approving an assigned workflow stage'
  );

  const stage1PendingQueue = await listPendingReviewsForReviewer(stage1StaffUser);
  assert(
    stage1PendingQueue.some((item) => item.booking.id === wfBooking.id),
    'Assigned Stage 1 reviewer sees booking in their pending review queue'
  );

  const stage1Approve = await reviewBookingStage({
    bookingId: wfBooking.id,
    decision: 'APPROVED',
    decisionNotes: 'Facility readiness verified',
    user: stage1StaffUser,
  });
  assert(
    stage1Approve.success === true &&
      stage1Approve.finalized === false &&
      stage1Approve.booking?.status === 'PENDING' &&
      stage1Approve.progress?.currentStageOrder === 2 &&
      stage1Approve.progress?.steps[0]?.status === 'APPROVED',
    'Approving Stage 1 advances workflow to Stage 2 while keeping booking PENDING'
  );

  const stage2PendingQueue = await listPendingReviewsForReviewer(stage2AdminUser);
  assert(
    stage2PendingQueue.some((item) => item.booking.id === wfBooking.id),
    'Assigned Stage 2 reviewer sees booking in their pending review queue after Stage 1'
  );

  const stage2Approve = await reviewBookingStage({
    bookingId: wfBooking.id,
    decision: 'APPROVED',
    decisionNotes: 'Final approval granted',
    user: stage2AdminUser,
  });
  const finalProgress = await getBookingApprovalProgress(stage2Approve.booking);
  assert(
    stage2Approve.success === true &&
      stage2Approve.finalized === true &&
      stage2Approve.booking?.status === 'APPROVED' &&
      finalProgress.steps.every((s) => s.status === 'APPROVED'),
    'Final stage performs availability check and approves booking with complete stage history'
  );

  console.log(`\n========================================`);
  console.log(`VERIFICATION SUMMARY: ${passed} passed, ${failed} failed`);
  console.log(`========================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runVerification().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
