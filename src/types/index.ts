export type Role = 'CITIZEN' | 'STAFF' | 'ADMIN';

export type BookingStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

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
  featured: boolean;
  isActive: boolean;
  rulesAndPolicies: string[];
  operatingHours: {
    open: string;
    close: string;
    days: string;
  };
}

export interface UploadedBookingDocument {
  id: string;
  name: string;
  path: string;
  size: number;
  mimeType: string;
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



export interface DamageReport {
  id: string;
  bookingId: string;
  bookingReference: string;
  hallId: string;
  hallName: string;
  inspectionStage?: InspectionStage;
  inspectionDate: string;
  status: DamageReportStatus;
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
  conflictReason?: 'APPROVED_BOOKING' | 'MAINTENANCE_WINDOW' | 'OUTSIDE_HOURS';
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
  items: MultiBookingItem[];
  totalBaseRentalFee: number;
  totalSecurityDeposit: number;
  combinedEstimatedTotal: number;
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
