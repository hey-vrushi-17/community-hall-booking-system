export type Role = 'CITIZEN' | 'STAFF' | 'ADMIN';

export interface StaffHallAssignment {
  id: string;
  staffUserId: string;
  staffEmail: string;
  hallId: string;
  hallName?: string;
  assignedByEmail?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface StaffMemberSummary {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  assignedHallIds: string[];
  createdAt: string;
  updatedAt: string;
}

export type InventoryCategory =
  | 'CHAIRS'
  | 'TABLES'
  | 'PROJECTORS'
  | 'SPEAKERS'
  | 'AIR_CONDITIONERS'
  | 'KITCHEN_EQUIPMENT'
  | 'OTHER';

export type InventoryCondition =
  | 'EXCELLENT'
  | 'GOOD'
  | 'FAIR'
  | 'NEEDS_REPAIR'
  | 'OUT_OF_SERVICE';

export interface HallInventoryItem {
  id: string;
  hallId: string;
  hallName: string;
  itemName: string;
  category: InventoryCategory;
  equipmentKey?: string | null;
  totalQuantity: number;
  availableQuantity: number;
  damagedQuantity: number;
  missingQuantity: number;
  condition: InventoryCondition;
  repairScheduledDate?: string | null;
  repairNotes?: string | null;
  lastInspectedAt?: string | null;
  updatedBy?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HallInventoryHistoryEntry {
  id: string;
  inventoryItemId: string;
  hallId: string;
  action: string;
  summary: string;
  actorEmail: string;
  previousQuantity?: number | null;
  newQuantity?: number | null;
  createdAt: string;
}

export type BookingStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export type CancellationRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface BookingCancellationRequest {
  id: string;
  requestReference: string;
  bookingId: string;
  bookingReference: string;
  hallId: string;
  hallName: string;
  userId?: string | null;
  requesterName: string;
  requesterEmail: string;
  status: CancellationRequestStatus;
  reason: string;
  withinCancellationWindow: boolean;
  cancellationWindowHours: number;
  decisionNotes?: string | null;
  decidedBy?: string | null;
  decidedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type EventPlanningCategory =
  | 'SEATING'
  | 'CATERING'
  | 'DECORATION'
  | 'EQUIPMENT'
  | 'FACILITY_PREP'
  | 'OTHER';

export interface EventPlanningTemplate {
  id: string;
  eventType: string;
  title: string;
  category: EventPlanningCategory;
  daysBeforeEvent: number;
  isStaffPrep: boolean;
  createdBy?: string | null;
  createdAt: string;
}

export interface EventPlanningTask {
  id: string;
  bookingId: string;
  userId?: string | null;
  title: string;
  category: EventPlanningCategory;
  dueDate?: string | null;
  completed: boolean;
  completedAt?: string | null;
  isCustom: boolean;
  assignedStaffEmail?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type MaintenanceStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export interface User {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  organization: string | null;
  role: Role;
  createdAt: string;
  updatedAt: string;
  documents?: UploadedBookingDocument[];
}

export type FloorPlanZoneType = 'SEATING' | 'STAGE' | 'ENTRANCE' | 'KITCHEN' | 'PARKING';

export interface FloorPlanZone {
  id: string;
  type: FloorPlanZoneType;
  label: string;
  description?: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Hall {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  hourlyRate: number;
  capacity: number;
  location: string;
  address: string;
  neighborhood: string;
  amenities: string[];
  images: {
    url: string;
    alt: string;
    credit?: string;
  }[];
  panoramicImages?: {
    url: string;
    alt: string;
    label?: string;
  }[];
  floorPlanUrl?: string | null;
  floorPlanZones?: FloorPlanZone[];
  latitude?: number | null;
  longitude?: number | null;
  featured: boolean;
  isActive: boolean;
  rulesAndPolicies: string[];
  operatingHours: {
    open: string;
    close: string;
    days: string;
  };
  setupBufferMinutes?: number;
  cleaningBufferMinutes?: number;
  accessibility?: VenueAccessibilityDetails;
}

export type AccessibilityNeedKey =
  | 'entrances'
  | 'ramps'
  | 'restrooms'
  | 'lifts'
  | 'parking'
  | 'seating'
  | 'assistance';

export interface VenueAccessibilityFeature {
  available: boolean;
  summary: string;
}

export interface VenueAccessibilityDetails {
  entrances: VenueAccessibilityFeature;
  ramps?: VenueAccessibilityFeature;
  restrooms: VenueAccessibilityFeature;
  lifts?: VenueAccessibilityFeature;
  parking: VenueAccessibilityFeature;
  seating: VenueAccessibilityFeature;
  assistance: VenueAccessibilityFeature;
}

export type DocumentVerificationStatus =
  | 'PENDING_REVIEW'
  | 'VERIFIED'
  | 'REJECTED_REPLACEMENT_REQUIRED';

export interface UploadedBookingDocument {
  id: string;
  name: string;
  path: string;
  size: number;
  mimeType: string;
  requirementLabel?: string;
  verificationStatus?: DocumentVerificationStatus;
  rejectionReason?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  uploadedAt?: string;
}

export interface EventDocumentRequirement {
  id: string;
  eventType: string;
  documentName: string;
  description?: string;
  isRequired: boolean;
  updatedBy?: string;
  updatedAt: string;
}

export interface ApprovalWorkflowStage {
  id: string;
  stageOrder: number;
  name: string;
  description?: string;
  allowedRoles: Array<'ADMIN' | 'STAFF'>;
  reviewerEmails: string[];
  updatedBy?: string;
  updatedAt: string;
}

export interface BookingApprovalStep {
  id: string;
  bookingId: string;
  stageId: string;
  stageOrder: number;
  stageName: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewerId?: string | null;
  reviewerEmail?: string | null;
  decisionNotes?: string | null;
  decidedAt?: string | null;
}

export interface BookingApprovalProgress {
  bookingId: string;
  bookingStatus: BookingStatus;
  totalStages: number;
  currentStageOrder: number | null;
  steps: BookingApprovalStep[];
}

export type WaitlistStatus = 'WAITING' | 'NOTIFIED' | 'CONVERTED' | 'EXPIRED' | 'CANCELLED';

export interface WaitlistEntry {
  id: string;
  hallId: string;
  hallName: string;
  userId?: string | null;
  requesterName: string;
  requesterEmail: string;
  requesterPhone: string;
  expectedAttendees?: number | null;
  bookingDate: string;
  startTime: string;
  endTime: string;
  status: WaitlistStatus;
  notifiedAt?: string | null;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
}



export type DamageReportStatus = 'NO_DAMAGE' | 'UNDER_REVIEW' | 'PENALTY_ASSESSED';
export type InspectionStage = 'PRE_EVENT' | 'POST_EVENT';
export type DisputeStatus = 'NONE' | 'OPEN' | 'RESOLVED';

export type BookingPaymentStatus =
  | 'UNPAID'
  | 'DEPOSIT_PAID'
  | 'PAID'
  | 'PARTIALLY_REFUNDED'
  | 'REFUNDED';

export type DepositRefundStatus =
  | 'NOT_PAID'
  | 'HELD'
  | 'PENDING_INSPECTION'
  | 'INSPECTION_PASSED'
  | 'PARTIALLY_RETURNED'
  | 'RETURNED'
  | 'FORFEITED';

export interface DepositReturnRecord {
  id: string;
  bookingId: string;
  bookingReference: string;
  requiredDeposit: number;
  returnedAmount: number;
  deductionAmount: number;
  refundStatus: DepositRefundStatus;
  returnMethod: 'STRIPE_REFUND' | 'BANK_TRANSFER' | 'CASH_DESK';
  referenceCode?: string | null;
  notes?: string | null;
  inspectionStatus?: DamageReportStatus | 'NOT_INSPECTED';
  recordedBy: string;
  recordedAt: string;
}

export interface DepositTrackingSummary {
  bookingId: string;
  bookingReference: string;
  requiredDeposit: number;
  amountPaid: number;
  depositCovered: number;
  paymentStatus: BookingPaymentStatus;
  paymentDeadline: string; // ISO 8601
  isPastDeadline: boolean;
  refundConditions: string[];
  inspectionStatus: DamageReportStatus | 'NOT_INSPECTED';
  inspectionDate?: string | null;
  inspectionNotes?: string | null;
  repairCost: number;
  refundStatus: DepositRefundStatus;
  returnedAmount: number;
  deductionAmount: number;
  returnedAt?: string | null;
  returnMethod?: string | null;
  returnReference?: string | null;
  returnNotes?: string | null;
}

export interface BookingPaymentRecord {
  id: string;
  bookingId: string;
  bookingReference: string;
  totalAmount: number;
  depositAmount: number;
  rentalAmount: number;
  amountPaid: number;
  refundedAmount: number;
  balanceDue: number;
  paymentStatus: BookingPaymentStatus;
  paymentMethod?: string | null;
  provider?: string | null;
  providerSessionId?: string | null;
  providerPaymentIntentId?: string | null;
  lastRefundId?: string | null;
  paidAt?: string | null;
  refundedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}



export type CleanlinessRating = 'GOOD' | 'FAIR' | 'NEEDS_CLEANING';
export type EquipmentConditionRating = 'INTACT' | 'MINOR_WEAR' | 'DAMAGED';

export interface InspectionChecklistEntry {
  id: string;
  label: string;
  checked: boolean;
}

export interface DamageReport {
  id: string;
  bookingId: string;
  bookingReference: string;
  hallId: string;
  hallName: string;
  inspectionStage?: InspectionStage;
  inspectionDate: string;
  status: DamageReportStatus;
  cleanlinessRating?: CleanlinessRating;
  equipmentCondition?: EquipmentConditionRating;
  inspectionChecklist?: InspectionChecklistEntry[];
  beforeConditionNotes?: string | null;
  beforeEvidence?: UploadedBookingDocument[];
  damageDescription: string;
  repairCost: number;
  penaltyAmount?: number;
  disputeDeadline?: string | null;
  disputeStatus?: DisputeStatus;
  disputeReason?: string | null;
  disputedAt?: string | null;
  evidence: UploadedBookingDocument[];
  inspectorId?: string | null;
  inspectorEmail: string;
  createdAt: string;
  updatedAt: string;
}



export interface Booking {
  id: string;
  referenceNumber: string;
  hallId: string;
  hallName?: string;
  userId?: string | null;
  
  // Requester
  requesterName: string;
  requesterEmail: string;
  requesterPhone: string;
  requesterOrg?: string | null;
  
  // Event
  eventName: string;
  eventType: string;
  expectedAttendees: number;
  specialRequests?: string | null;
  accessibilityRequest?: string | null;

  // Event Setup Planning
  roomLayout?: 'THEATER' | 'CLASSROOM' | 'BANQUET' | 'U_SHAPE' | 'OPEN_FLOOR' | null;
  setupMinutes?: number;
  cleanupMinutes?: number;
  equipmentRequests?: Array<{
    id: 'tables' | 'chairs' | 'microphones' | 'projector' | 'podium';
    quantity: number;
  }>;
  preferredLanguage?: 'en' | 'hi' | 'mr' | 'kn';
  reminderEnabled?: boolean;
  reminderLeadHours?: number | null;
  reminderSentAt?: string | null;
  retentionStatus?: RetentionRecordStatus;
  retentionReviewedAt?: string | null;
  retentionReviewedBy?: string | null;
  retentionNotes?: string | null;
  
  // Schedule
  startTime: string; // ISO 8601
  endTime: string;   // ISO 8601
  
  // Decision details
  status: BookingStatus;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  decisionNotes?: string | null;
  
  createdAt: string;
  updatedAt: string;
  documents?: UploadedBookingDocument[];
}

export interface MaintenanceWindow {
  id: string;
  hallId: string;
  hallName?: string;
  title: string;
  reason: string;
  startTime: string; // ISO 8601 UTC
  endTime: string;   // ISO 8601 UTC
  status: MaintenanceStatus;
  createdBy?: string | null;
  createdAt: string;
  updatedAt: string;
  documents?: UploadedBookingDocument[];
}

export interface AuditEvent {
  id: string;
  actorId?: string | null;
  actorEmail: string;
  action: string;
  entityType:
    | 'Booking'
    | 'Hall'
    | 'MaintenanceWindow'
    | 'Profile'
    | 'Consent'
    | 'DeletionRequest'
    | 'BreachIncident'
    | 'DamageReport'
    | 'Payment'
    | 'Waitlist'
    | 'CheckIn'
    | 'Feedback'
    | 'MultiBooking'
    | 'RecurringBooking'
    | 'BookingAmendment'
    | 'Backup'
    | 'DocumentTemplate'
    | 'StaffTask'
    | 'SupportTicket'
    | 'Settings'
    | 'VenueVerification';
  entityId: string;
  summary: string;
  metadata?: Record<string, unknown>;
  timestamp: string;
}

export type ConsentType =
  | 'COOKIE_ESSENTIAL'
  | 'COOKIE_FUNCTIONAL'
  | 'COOKIE_ANALYTICS'
  | 'MARKETING_EMAIL'
  | 'TERMS_AND_PRIVACY'
  | 'PAYMENT_TERMS';

export interface CookiePreferences {
  necessary: true;
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
  version: string;
  updatedAt: string;
  documents?: UploadedBookingDocument[];
}

export interface ConsentRecord {
  id: string;
  userId?: string | null;
  subjectEmail?: string | null;
  consentType: ConsentType;
  granted: boolean;
  policyVersion: string;
  source: string;
  legalBasis: string;
  recordedAt: string;
  metadata?: Record<string, unknown>;
}

export type DeletionRequestStatus = 'PENDING' | 'IN_REVIEW' | 'COMPLETED' | 'REJECTED';

export interface DataDeletionRequest {
  id: string;
  referenceCode: string;
  userId?: string | null;
  requesterEmail: string;
  requesterName?: string | null;
  bookingReference?: string | null;
  scope: 'FULL_ACCOUNT' | 'BOOKING_PII' | 'MARKETING_DATA';
  reason?: string | null;
  status: DeletionRequestStatus;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  resolutionNotes?: string | null;
  anonymizedRecordsCount: number;
  createdAt: string;
  updatedAt: string;
  documents?: UploadedBookingDocument[];
}

export type BreachSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type BreachStatus =
  | 'DETECTED'
  | 'CONTAINED'
  | 'ASSESSING'
  | 'NOTIFIED_AUTHORITY'
  | 'NOTIFIED_SUBJECTS'
  | 'RESOLVED';

export interface BreachIncident {
  id: string;
  incidentCode: string;
  title: string;
  severity: BreachSeverity;
  status: BreachStatus;
  affectedDataCategories: string[];
  estimatedAffectedSubjects: number;
  summary: string;
  containmentActions: string;
  detectedAt: string;
  notificationDeadlineAt: string; // 72 hours after detectedAt (GDPR Art. 33)
  authorityNotifiedAt?: string | null;
  subjectsNotifiedAt?: string | null;
  reportedBy: string;
  createdAt: string;
  updatedAt: string;
  documents?: UploadedBookingDocument[];
}

export interface BookingFeeSummary {
  hourlyRate: number;
  durationHours: number;
  baseRentalFee: number;
  setupAndEquipmentFee?: number;
  securityDeposit: number;
  estimatedTotalDueOnApproval: number;
  currency: 'INR';
}

export interface TimeSlot {
  startTime: string;
  endTime: string;
  isAvailable: boolean;
  conflictReason?: 'APPROVED_BOOKING' | 'BUFFER_PERIOD' | 'MAINTENANCE_WINDOW' | 'OUTSIDE_HOURS';
  conflictDetails?: string;
  bookingStatus?: BookingStatus;
}

export interface AvailabilityCheckResult {
  isAvailable: boolean;
  hallId: string;
  requestedStart: string;
  requestedEnd: string;
  conflictingBookings: Booking[];
  conflictingMaintenance: MaintenanceWindow[];
  message: string;
  dataSource: 'ISOLATED_SAMPLE_STORE' | 'LIVE_DATABASE';
}

export interface HallFilters {
  search?: string;
  minCapacity?: number;
  maxCapacity?: number;
  amenities?: string[];
  accessibilityNeeds?: AccessibilityNeedKey[];
  date?: string;
}

export interface HallUtilization {
  hallId: string;
  hallName: string;
  capacity: number;
  totalBookings: number;
  approvedHours: number;
  utilizationRate: number; // percentage (0-100)
}

export interface AdminDashboardSummary {
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  activeMaintenanceCount: number;
  totalBookingsCount: number;
  hallUtilization: HallUtilization[];
  recentPendingRequests: Booking[];
  upcomingApprovedBookings: Booking[];
  activeMaintenance: MaintenanceWindow[];
}

export type CheckInStatus = 'NOT_CHECKED_IN' | 'CHECKED_IN' | 'COMPLETED';

export interface FollowUpTask {
  id: string;
  title: string;
  assignee?: string;
  dueDate?: string;
  completed: boolean;
  completedAt?: string | null;
}

export interface BookingCheckInRecord {
  bookingId: string;
  referenceNumber: string;
  hallId: string;
  hallName: string;
  eventName: string;
  requesterName: string;
  requesterEmail: string;
  startTime: string;
  endTime: string;
  status: CheckInStatus;
  checkedInAt?: string | null;
  checkedInBy?: string | null;
  checkedOutAt?: string | null;
  checkedOutBy?: string | null;
  checkInNotes?: string | null;
  verifiedVia?: 'REFERENCE' | 'QR_CODE' | 'LIST';
  hallInspected: boolean;
  inspectedAt?: string | null;
  inspectedBy?: string | null;
  inspectionSummary?: string | null;
  followUpTasks: FollowUpTask[];
  updatedAt: string;
}

export interface EventFeedback {
  id: string;
  bookingId: string;
  referenceNumber: string;
  hallId: string;
  hallName: string;
  eventName: string;
  userId?: string | null;
  requesterName: string;
  requesterEmail: string;
  cleanlinessRating: number;
  accessibilityRating: number;
  facilitiesRating: number;
  bookingProcessRating: number;
  overallRating: number;
  comments?: string | null;
  adminResponse?: string | null;
  respondedBy?: string | null;
  respondedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}





export interface MultiBookingItem {
  bookingId: string;
  referenceNumber: string;
  hallId: string;
  hallName: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  baseRentalFee: number;
  securityDeposit: number;
  estimatedTotal: number;
  status?: string;
}

export interface MultiBookingGroup {
  id: string;
  groupReference: string;
  userId?: string | null;
  requesterName: string;
  requesterEmail: string;
  requesterPhone: string;
  requesterOrg?: string;
  eventName: string;
  eventType: string;
  expectedAttendees: number;
  combinedCapacity?: number;
  status?: 'PENDING' | 'APPROVED' | 'REJECTED';
  items: MultiBookingItem[];
  totalBaseRentalFee: number;
  totalSecurityDeposit: number;
  combinedEstimatedTotal: number;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  decisionNotes?: string | null;
  createdAt: string;
  updatedAt: string;
}



export type RecurrenceFrequency = 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY';

export interface RecurringBookingItem {
  bookingId: string;
  referenceNumber: string;
  occurrenceIndex: number;
  bookingDate: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  baseRentalFee: number;
  securityDeposit: number;
  estimatedTotal: number;
  status?: BookingStatus;
}

export interface RecurringBookingConflictInfo {
  bookingId: string;
  referenceNumber: string;
  occurrenceIndex: number;
  bookingDate: string;
  startTime: string;
  endTime: string;
  status: BookingStatus;
  isAvailable: boolean;
  conflictMessage?: string;
  conflictingBookings: Array<{
    id: string;
    referenceNumber: string;
    eventName: string;
    startTime: string;
    endTime: string;
  }>;
  conflictingMaintenance: Array<{
    id: string;
    title: string;
    startTime: string;
    endTime: string;
  }>;
}

export interface RecurringBookingSeries {
  id: string;
  seriesReference: string;
  userId?: string | null;
  hallId: string;
  hallName: string;
  requesterName: string;
  requesterEmail: string;
  requesterPhone: string;
  requesterOrg?: string;
  eventName: string;
  eventType: string;
  expectedAttendees: number;
  frequency: RecurrenceFrequency;
  startDate: string;
  startTime: string;
  endTime: string;
  occurrences: number;
  specialRequests?: string;
  items: RecurringBookingItem[];
  totalBaseRentalFee: number;
  totalSecurityDeposit: number;
  combinedEstimatedTotal: number;
  createdAt: string;
  updatedAt: string;
}

export type AmendmentStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface BookingAmendment {
  id: string;
  amendmentReference: string;
  bookingId: string;
  bookingReference: string;
  hallId: string;
  hallName: string;
  userId?: string | null;
  requesterName: string;
  requesterEmail: string;
  status: AmendmentStatus;
  reason: string;
  originalDate: string;
  originalStartTime: string;
  originalEndTime: string;
  originalAttendees: number;
  originalSpecialRequests?: string | null;
  originalEstimatedTotal: number;
  requestedDate: string;
  requestedStartTime: string;
  requestedEndTime: string;
  requestedAttendees: number;
  requestedRoomLayout?: string;
  requestedEquipment?: Array<{ id: string; quantity: number }>;
  requestedNotes?: string;
  revisedBaseRentalFee: number;
  revisedSetupAndEquipmentFee: number;
  revisedSecurityDeposit: number;
  revisedEstimatedTotal: number;
  priceDifference: number;
  feeLineItems: Array<{ label: string; amount: number }>;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  decisionNotes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BackupSnapshotPayload {
  version: string;
  generatedAt: string;
  halls: Hall[];
  bookings: Booking[];
  maintenance: MaintenanceWindow[];
  waitlist: WaitlistEntry[];
  feedback: EventFeedback[];
}

export interface BackupSnapshotRecord {
  id: string;
  snapshotCode: string;
  triggerType: 'MANUAL' | 'SCHEDULED';
  createdBy: string;
  recordCounts: {
    halls: number;
    bookings: number;
    maintenance: number;
    waitlist: number;
    feedback: number;
  };
  sizeBytes: number;
  checksumSha256: string;
  storagePath?: string | null;
  payload?: BackupSnapshotPayload;
  createdAt: string;
}

export type DocumentTemplateCategory =
  | 'EVENT_RULES'
  | 'SETUP_INSTRUCTIONS'
  | 'REQUIRED_FORM'
  | 'OTHER';

export type DocumentTemplateTarget = 'HALL' | 'BOOKING';

export interface DocumentTemplate {
  id: string;
  title: string;
  category: DocumentTemplateCategory;
  description?: string | null;
  targetType: DocumentTemplateTarget;
  targetId: string;
  targetLabel?: string;
  contentText?: string | null;
  fileName?: string | null;
  filePath?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
  attachedBy: string;
  createdAt: string;
  updatedAt: string;
}



export type StaffTaskCategory = 'INSPECTION' | 'SETUP' | 'CLEANING' | 'MAINTENANCE';
export type StaffTaskStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED';

export interface StaffTask {
  id: string;
  title: string;
  category: StaffTaskCategory;
  hallId?: string | null;
  hallName?: string | null;
  bookingId?: string | null;
  bookingReference?: string | null;
  assignedTo: string;
  dueDate: string;
  notes?: string | null;
  status: StaffTaskStatus;
  createdBy: string;
  completedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}



export type SupportTicketStatus = 'OPEN' | 'IN_REVIEW' | 'RESOLVED';
export type SupportTicketCategory =
  | 'BOOKING_CHANGE'
  | 'PAYMENT_REFUND'
  | 'ACCESSIBILITY_SETUP'
  | 'TECHNICAL'
  | 'OTHER';

export interface SupportTicket {
  id: string;
  ticketReference: string;
  bookingReference?: string | null;
  bookingId?: string | null;
  userId?: string | null;
  requesterName: string;
  requesterEmail: string;
  category: SupportTicketCategory;
  subject: string;
  message: string;
  status: SupportTicketStatus;
  staffResponse?: string | null;
  respondedBy?: string | null;
  respondedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}



export interface SystemSettings {
  defaultOpeningHour: string;
  defaultClosingHour: string;
  maxAdvanceBookingDays: number;
  cancellationWindowHours: number;
  changeRequestDeadlineHours: number;
  depositPercentage: number;
  minimumDepositInr: number;
  waitlistClaimWindowHours: number;
  sendConfirmationEmails: boolean;
  sendApprovalEmails: boolean;
  sendMaintenanceImpactEmails: boolean;
  sendFeedbackInvitations: boolean;
  sendEventReminders?: boolean;
  eventReminderLeadHours?: number;
  defaultSetupBufferMinutes?: number;
  defaultCleaningBufferMinutes?: number;
  generalPolicyNotes: string;
  updatedBy?: string;
  updatedAt: string;
}

export type VenueVerificationStatus = 'VERIFIED' | 'NEEDS_UPDATE' | 'UNVERIFIED';

export interface VenueVerificationRecord {
  hallId: string;
  hallName: string;
  addressVerified: boolean;
  ratesVerified: boolean;
  amenitiesVerified: boolean;
  accessibilityVerified: boolean;
  photosVerified: boolean;
  status: VenueVerificationStatus;
  notes?: string | null;
  verifiedBy: string;
  verifiedAt: string;
  updatedAt: string;
}

export interface VenueAccessInstructions {
  hallId: string;
  arrivalDetails: string;
  entryInstructions: string;
  setupMinutesBefore: number;
  teardownMinutesAfter: number;
  setupNotes: string;
  staffContactName: string;
  staffContactRole: string;
  staffContactPhone: string;
  staffContactEmail: string;
  updatedBy?: string | null;
  updatedAt?: string;
}

export interface BookingVenueAccessPayload {
  bookingId: string;
  bookingReference: string;
  hallId: string;
  hallName: string;
  hallAddress?: string;
  setupOpensAt: string;
  eventStartsAt: string;
  eventEndsAt: string;
  premisesClearBy: string;
  instructions: VenueAccessInstructions;
}

export interface EventSetupSheetData {
  bookingId: string;
  referenceNumber: string;
  hallId: string;
  hallName: string;
  hallAddress: string;
  eventName: string;
  eventType: string;
  expectedAttendees: number;
  requesterName: string;
  requesterOrg?: string | null;
  requesterPhone: string;
  requesterEmail: string;
  eventDate: string;
  setupStartsAt: string;
  eventWindow: string;
  cleanupEndsAt: string;
  setupMinutes: number;
  cleanupMinutes: number;
  roomLayoutLabel: string;
  roomLayoutDescription: string;
  equipmentChecklist: Array<{
    id: string;
    label: string;
    quantity: number;
    unitLabel: string;
  }>;
  specialRequests?: string | null;
  decisionNotes?: string | null;
  generatedAt: string;
}

export type OperationalChecklistCategory =
  | 'OPENING'
  | 'CLOSING'
  | 'CLEANING'
  | 'SAFETY'
  | 'EQUIPMENT_RETURN';

export interface OperationalChecklistItem {
  id: string;
  bookingId: string;
  bookingReference: string;
  hallId: string;
  category: OperationalChecklistCategory;
  title: string;
  isCompleted: boolean;
  completedBy?: string | null;
  completedAt?: string | null;
  hasIssue: boolean;
  issueNotes?: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface OperationalChecklistSummary {
  total: number;
  completed: number;
  issuesCount: number;
  byCategory: Record<
    OperationalChecklistCategory,
    { total: number; completed: number; issuesCount: number }
  >;
}

export type RetentionRecordStatus = 'ACTIVE' | 'ARCHIVED' | 'REMOVED';

export interface DataRetentionPolicy {
  approvedBookingRetentionDays: number;
  closedBookingRetentionDays: number;
  documentRetentionDays: number;
  autoArchiveEnabled: boolean;
  policyVersion: string;
  updatedBy?: string | null;
  updatedAt: string;
}

export interface RetentionReviewCandidate {
  bookingId: string;
  referenceNumber: string;
  hallName: string;
  eventName: string;
  bookingStatus: BookingStatus;
  requesterName: string;
  requesterEmail: string;
  eventEndTime: string;
  createdAt: string;
  ageDays: number;
  applicableRetentionDays: number;
  documentRetentionDays: number;
  documentCount: number;
  bookingDueForRetention: boolean;
  documentsDueForRetention: boolean;
  retentionStatus: RetentionRecordStatus;
  retentionReviewedAt?: string | null;
  retentionReviewedBy?: string | null;
  retentionNotes?: string | null;
}
