import { z } from 'zod';
import {
  Booking,
  BookingVenueAccessPayload,
  Hall,
  VenueAccessInstructions,
} from '@/types';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getTrustedServerClient } from '@/lib/supabase/server';
import { bookingStore } from '@/lib/services/booking-store';

export const VenueAccessInputSchema = z.object({
  arrivalDetails: z
    .string()
    .trim()
    .min(10, 'Arrival details must be at least 10 characters.')
    .max(1200),
  entryInstructions: z
    .string()
    .trim()
    .min(10, 'Entry instructions must be at least 10 characters.')
    .max(1200),
  setupMinutesBefore: z.coerce
    .number()
    .int('Setup lead time must be a whole number of minutes.')
    .min(0, 'Setup lead time cannot be negative.')
    .max(240, 'Setup lead time cannot exceed 240 minutes.'),
  teardownMinutesAfter: z.coerce
    .number()
    .int('Teardown buffer must be a whole number of minutes.')
    .min(0, 'Teardown buffer cannot be negative.')
    .max(240, 'Teardown buffer cannot exceed 240 minutes.'),
  setupNotes: z.string().trim().max(1000).optional().default(''),
  staffContactName: z
    .string()
    .trim()
    .min(2, 'Staff contact name is required.')
    .max(120),
  staffContactRole: z
    .string()
    .trim()
    .min(2, 'Staff contact role is required.')
    .max(120)
    .default('Facility Duty Supervisor'),
  staffContactPhone: z
    .string()
    .trim()
    .min(6, 'Staff contact phone is required.')
    .max(40),
  staffContactEmail: z
    .string()
    .trim()
    .email('Valid staff contact email is required.')
    .max(160),
});

export type VenueAccessInput = z.infer<typeof VenueAccessInputSchema>;

export interface VenueAccessViewer {
  isAdmin?: boolean;
  userId?: string | null;
  userEmail?: string | null;
}

interface DatabaseHallAccessRow {
  hall_id: string;
  arrival_details: string;
  entry_instructions: string;
  setup_minutes_before: number;
  teardown_minutes_after: number;
  setup_notes: string | null;
  staff_contact_name: string;
  staff_contact_role: string;
  staff_contact_phone: string;
  staff_contact_email: string;
  updated_by: string | null;
  updated_at: string;
}

// In-memory store for development sample mode or fallback
const runtimeAccessStore = new Map<string, VenueAccessInstructions>();

function hashCode(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

const DUTY_STAFF_ROSTER = [
  { name: 'Raghavendra Kulkarni', role: 'Facility Duty Supervisor', phone: '+91 80 2294 4108' },
  { name: 'Meenakshi Deshmukh', role: 'Venue Operations Coordinator', phone: '+91 80 2294 4114' },
  { name: 'Suresh Gowda', role: 'Senior Caretaker & Access Officer', phone: '+91 80 2294 4122' },
  { name: 'Ananya Nair', role: 'Municipal Hall Steward', phone: '+91 80 2294 4135' },
  { name: 'Prakash Shetty', role: 'Facility Security & Handover Lead', phone: '+91 80 2294 4149' },
];

export function buildDefaultVenueAccessForHall(hall: Pick<Hall, 'id' | 'slug' | 'name' | 'address' | 'neighborhood' | 'operatingHours'>): VenueAccessInstructions {
  const seed = hashCode(hall.id || hall.slug || hall.name);
  const staff = DUTY_STAFF_ROSTER[seed % DUTY_STAFF_ROSTER.length];
  const gateNumber = (seed % 3) + 1;
  const setupMinutesBefore = [30, 45, 60][seed % 3];
  const teardownMinutesAfter = [30, 30, 45][seed % 3];
  const lockboxCode = String(1000 + (seed % 8999));
  const safeSlug = (hall.slug || hall.id || 'facility')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .slice(0, 32);

  return {
    hallId: hall.id,
    arrivalDetails: `Arrive via Gate ${gateNumber} (Main Civic Entrance) at ${hall.address}. Report to the ${hall.name} Reception & Security Desk in ${hall.neighborhood} with your approved booking reference and photo ID. Loading bay and reserved organizer parking are adjacent to Gate ${gateNumber}.`,
    entryInstructions: `The on-duty caretaker will unlock the main hall doors upon verifying your booking reference. For early-morning or off-peak handover, use the CivicSpaces Key Locker at the security booth (Access PIN #${lockboxCode} — active only on your approved booking date) and sign the hall handover register.`,
    setupMinutesBefore,
    teardownMinutesAfter,
    setupNotes: `Complimentary setup access opens ${setupMinutesBefore} minutes before your booked start time (within facility operating hours ${hall.operatingHours?.open || '08:00'}–${hall.operatingHours?.close || '22:00'}). All equipment, decor, and catering items must be cleared within ${teardownMinutesAfter} minutes after your event ends.`,
    staffContactName: staff.name,
    staffContactRole: staff.role,
    staffContactPhone: staff.phone,
    staffContactEmail: `${safeSlug}.desk@civicspaces.gov.in`,
  };
}

function mapAccessRow(row: DatabaseHallAccessRow): VenueAccessInstructions {
  return {
    hallId: row.hall_id,
    arrivalDetails: row.arrival_details,
    entryInstructions: row.entry_instructions,
    setupMinutesBefore: Number(row.setup_minutes_before),
    teardownMinutesAfter: Number(row.teardown_minutes_after),
    setupNotes: row.setup_notes || '',
    staffContactName: row.staff_contact_name,
    staffContactRole: row.staff_contact_role,
    staffContactPhone: row.staff_contact_phone,
    staffContactEmail: row.staff_contact_email,
    updatedBy: row.updated_by,
    updatedAt: row.updated_at,
  };
}

export async function getVenueAccessForHall(hall: Hall): Promise<VenueAccessInstructions> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await getTrustedServerClient();
      if (supabase) {
        const { data, error } = await supabase
          .from('hall_access_instructions')
          .select('*')
          .eq('hall_id', hall.id)
          .maybeSingle();

        if (!error && data) {
          return mapAccessRow(data as DatabaseHallAccessRow);
        }
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
      // Fall back to deterministic hall-specific defaults if migration is pending
    }
  }

  return runtimeAccessStore.get(hall.id) || buildDefaultVenueAccessForHall(hall);
}

export async function upsertVenueAccessForHall(
  hall: Hall,
  input: VenueAccessInput,
  actor?: { id?: string | null; email: string }
): Promise<VenueAccessInstructions> {
  const nowIso = new Date().toISOString();
  const nextRecord: VenueAccessInstructions = {
    hallId: hall.id,
    arrivalDetails: input.arrivalDetails,
    entryInstructions: input.entryInstructions,
    setupMinutesBefore: input.setupMinutesBefore,
    teardownMinutesAfter: input.teardownMinutesAfter,
    setupNotes: input.setupNotes || '',
    staffContactName: input.staffContactName,
    staffContactRole: input.staffContactRole,
    staffContactPhone: input.staffContactPhone,
    staffContactEmail: input.staffContactEmail,
    updatedBy: actor?.email || null,
    updatedAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    const supabase = await getTrustedServerClient();
    if (supabase) {
      const { data, error } = await supabase
        .from('hall_access_instructions')
        .upsert(
          {
            hall_id: hall.id,
            arrival_details: nextRecord.arrivalDetails,
            entry_instructions: nextRecord.entryInstructions,
            setup_minutes_before: nextRecord.setupMinutesBefore,
            teardown_minutes_after: nextRecord.teardownMinutesAfter,
            setup_notes: nextRecord.setupNotes,
            staff_contact_name: nextRecord.staffContactName,
            staff_contact_role: nextRecord.staffContactRole,
            staff_contact_phone: nextRecord.staffContactPhone,
            staff_contact_email: nextRecord.staffContactEmail,
            updated_by: actor?.email || null,
            updated_at: nowIso,
          },
          { onConflict: 'hall_id' }
        )
        .select('*')
        .single();

      if (error) {
        throw new Error(`Failed to save venue access instructions: ${error.message}`);
      }

      if (actor?.email) {
        try {
          await bookingStore.recordAuditEvent({
            actorId: actor.id || null,
            actorEmail: actor.email,
            action: 'UPDATE_HALL_ACCESS_INSTRUCTIONS',
            entityType: 'Hall',
            entityId: hall.id,
            summary: `Updated venue access instructions for ${hall.name}`,
            metadata: {
              setupMinutesBefore: nextRecord.setupMinutesBefore,
              teardownMinutesAfter: nextRecord.teardownMinutesAfter,
              staffContactName: nextRecord.staffContactName,
            },
          });
        } catch {
          // Non-blocking audit log
        }
      }

      return mapAccessRow(data as DatabaseHallAccessRow);
    }
  }

  runtimeAccessStore.set(hall.id, nextRecord);

  if (actor?.email) {
    try {
      await bookingStore.recordAuditEvent({
        actorId: actor.id || null,
        actorEmail: actor.email,
        action: 'UPDATE_HALL_ACCESS_INSTRUCTIONS',
        entityType: 'Hall',
        entityId: hall.id,
        summary: `Updated venue access instructions for ${hall.name}`,
        metadata: {
          setupMinutesBefore: nextRecord.setupMinutesBefore,
          teardownMinutesAfter: nextRecord.teardownMinutesAfter,
          staffContactName: nextRecord.staffContactName,
        },
      });
    } catch {
      // Non-blocking audit log
    }
  }

  return nextRecord;
}

export function isBookingOwnerOrAdmin(
  booking: Pick<Booking, 'userId' | 'requesterEmail'>,
  viewer: VenueAccessViewer
): boolean {
  if (viewer.isAdmin) {
    return true;
  }
  if (viewer.userId && booking.userId && viewer.userId === booking.userId) {
    return true;
  }
  if (
    viewer.userEmail &&
    booking.requesterEmail &&
    viewer.userEmail.trim().toLowerCase() === booking.requesterEmail.trim().toLowerCase()
  ) {
    return true;
  }
  return false;
}

export async function getVenueAccessForAuthorizedBooking(
  booking: Booking,
  hall: Hall | null,
  viewer: VenueAccessViewer
): Promise<
  | { authorized: true; payload: BookingVenueAccessPayload }
  | { authorized: false; status: number; reason: string }
> {
  if (!isBookingOwnerOrAdmin(booking, viewer)) {
    return {
      authorized: false,
      status: 403,
      reason: 'Forbidden: Venue access instructions are only visible to the relevant booker.',
    };
  }

  if (booking.status !== 'APPROVED') {
    return {
      authorized: false,
      status: 403,
      reason: 'Venue access instructions are only available once the booking is approved.',
    };
  }

  const effectiveHall: Hall =
    hall ||
    ({
      id: booking.hallId,
      slug: booking.hallId,
      name: booking.hallName || 'Community Hall',
      tagline: '',
      description: '',
      hourlyRate: 0,
      capacity: 0,
      location: '',
      address: 'Municipal Civic Facility',
      neighborhood: 'Civic Center',
      amenities: [],
      images: [],
      featured: false,
      isActive: true,
      rulesAndPolicies: [],
      operatingHours: { open: '08:00', close: '22:00', days: 'Monday through Sunday' },
    } satisfies Hall);

  const instructions = await getVenueAccessForHall(effectiveHall);
  const startMs = new Date(booking.startTime).getTime();
  const endMs = new Date(booking.endTime).getTime();
  const setupOpensAt = new Date(
    startMs - instructions.setupMinutesBefore * 60 * 1000
  ).toISOString();
  const premisesClearBy = new Date(
    endMs + instructions.teardownMinutesAfter * 60 * 1000
  ).toISOString();

  return {
    authorized: true,
    payload: {
      bookingId: booking.id,
      bookingReference: booking.referenceNumber,
      hallId: effectiveHall.id,
      hallName: effectiveHall.name,
      hallAddress: effectiveHall.address,
      setupOpensAt,
      eventStartsAt: booking.startTime,
      eventEndsAt: booking.endTime,
      premisesClearBy,
      instructions,
    },
  };
}
