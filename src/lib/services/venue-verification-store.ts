import { VenueVerificationRecord, VenueVerificationStatus } from '@/types';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { bookingStore } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';

interface DatabaseVenueVerificationRow {
  hall_id: string;
  hall_name: string;
  address_verified: boolean;
  rates_verified: boolean;
  amenities_verified: boolean;
  accessibility_verified: boolean;
  photos_verified: boolean;
  status: VenueVerificationStatus;
  notes: string | null;
  verified_by: string;
  verified_at: string;
  updated_at: string;
}

function mapVerificationRow(row: DatabaseVenueVerificationRow): VenueVerificationRecord {
  return {
    hallId: row.hall_id,
    hallName: row.hall_name,
    addressVerified: Boolean(row.address_verified),
    ratesVerified: Boolean(row.rates_verified),
    amenitiesVerified: Boolean(row.amenities_verified),
    accessibilityVerified: Boolean(row.accessibility_verified),
    photosVerified: Boolean(row.photos_verified),
    status: row.status,
    notes: row.notes,
    verifiedBy: row.verified_by,
    verifiedAt: row.verified_at,
    updatedAt: row.updated_at,
  };
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('venue_verifications'))
  );
}

async function reconstructVerificationsFromAuditLogs(): Promise<VenueVerificationRecord[]> {
  const events = await bookingStore.getAuditEvents();
  const ordered = [...events].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  const map = new Map<string, VenueVerificationRecord>();
  for (const ev of ordered) {
    if (ev.entityType !== 'VenueVerification') continue;
    const rec = ev.metadata?.verification as VenueVerificationRecord | undefined;
    if (rec?.hallId) {
      map.set(rec.hallId, rec);
    }
  }
  return Array.from(map.values());
}

export async function listVenueVerifications(): Promise<VenueVerificationRecord[]> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient.from('venue_verifications').select('*');
      if (!error && data) {
        return (data as unknown as DatabaseVenueVerificationRow[]).map(mapVerificationRow);
      }
      if (error && !isMissingTableError(error)) {
        console.error('List venue verifications error:', error);
      }
    }
  }
  return reconstructVerificationsFromAuditLogs();
}

export async function getVenueVerificationForHall(
  hallId: string
): Promise<VenueVerificationRecord | null> {
  const all = await listVenueVerifications();
  return all.find((v) => v.hallId === hallId) || null;
}

export async function saveVenueVerification(params: {
  hallId: string;
  addressVerified: boolean;
  ratesVerified: boolean;
  amenitiesVerified: boolean;
  accessibilityVerified: boolean;
  photosVerified: boolean;
  notes?: string;
  staffEmail: string;
}): Promise<VenueVerificationRecord> {
  const hall = await getHallById(params.hallId);
  if (!hall) {
    throw new Error('Hall not found.');
  }

  const allChecked =
    params.addressVerified &&
    params.ratesVerified &&
    params.amenitiesVerified &&
    params.accessibilityVerified &&
    params.photosVerified;

  const status: VenueVerificationStatus = allChecked ? 'VERIFIED' : 'NEEDS_UPDATE';
  const nowIso = new Date().toISOString();

  const record: VenueVerificationRecord = {
    hallId: hall.id,
    hallName: hall.name,
    addressVerified: params.addressVerified,
    ratesVerified: params.ratesVerified,
    amenitiesVerified: params.amenitiesVerified,
    accessibilityVerified: params.accessibilityVerified,
    photosVerified: params.photosVerified,
    status,
    notes: params.notes?.trim() || null,
    verifiedBy: params.staffEmail,
    verifiedAt: nowIso,
    updatedAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('venue_verifications')
        .upsert(
          {
            hall_id: record.hallId,
            hall_name: record.hallName,
            address_verified: record.addressVerified,
            rates_verified: record.ratesVerified,
            amenities_verified: record.amenitiesVerified,
            accessibility_verified: record.accessibilityVerified,
            photos_verified: record.photosVerified,
            status: record.status,
            notes: record.notes,
            verified_by: record.verifiedBy,
            verified_at: record.verifiedAt,
            updated_at: record.updatedAt,
          },
          { onConflict: 'hall_id' }
        )
        .select('*')
        .single();

      if (!error && data) {
        const mapped = mapVerificationRow(data as unknown as DatabaseVenueVerificationRow);
        await bookingStore.recordAuditEvent({
          actorEmail: params.staffEmail,
          action: 'VENUE_VERIFICATION_SAVED',
          entityType: 'VenueVerification',
          entityId: mapped.hallId,
          summary: `Reviewed venue data quality for ${mapped.hallName}: ${mapped.status}`,
          metadata: { verification: mapped },
        });
        return mapped;
      }
    }
  }

  await bookingStore.recordAuditEvent({
    actorEmail: params.staffEmail,
    action: 'VENUE_VERIFICATION_SAVED',
    entityType: 'VenueVerification',
    entityId: record.hallId,
    summary: `Reviewed venue data quality for ${record.hallName}: ${record.status}`,
    metadata: { verification: record },
  });
  return record;
}
