import crypto from 'crypto';
import {
  BackupSnapshotPayload,
  BackupSnapshotRecord,
  Booking,
  BookingStatus,
  Hall,
} from '@/types';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import {
  bookingStore,
  getAllBookings,
  getAllMaintenance,
} from '@/lib/services/booking-store';
import { getAllHallsAdmin } from '@/lib/services/hall-service';
import { getAllWaitlistEntries } from '@/lib/services/waitlist-store';
import { getAllFeedback } from '@/lib/services/feedback-store';

interface DatabaseBackupRow {
  id: string;
  snapshot_code: string;
  trigger_type: 'MANUAL' | 'SCHEDULED';
  created_by: string;
  record_counts: BackupSnapshotRecord['recordCounts'];
  size_bytes: number;
  checksum_sha256: string;
  storage_path: string | null;
  snapshot_payload: BackupSnapshotPayload;
  created_at: string;
}

function mapBackupRow(row: DatabaseBackupRow, includePayload = false): BackupSnapshotRecord {
  return {
    id: row.id,
    snapshotCode: row.snapshot_code,
    triggerType: row.trigger_type,
    createdBy: row.created_by,
    recordCounts: row.record_counts,
    sizeBytes: Number(row.size_bytes),
    checksumSha256: row.checksum_sha256,
    storagePath: row.storage_path,
    payload: includePayload ? row.snapshot_payload : undefined,
    createdAt: row.created_at,
  };
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('system_backups'))
  );
}

function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  return `${local.slice(0, 2)}***@${domain}`;
}

function maskPhone(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, trimmed.length - 4))}${trimmed.slice(-4)}`;
}

export async function exportHallsDataset(params: {
  format: 'csv' | 'json';
  actorEmail: string;
}): Promise<{ content: string; contentType: string; filename: string }> {
  const halls = await getAllHallsAdmin(true);

  await bookingStore.recordAuditEvent({
    actorEmail: params.actorEmail,
    action: 'DATA_EXPORT_HALLS',
    entityType: 'Backup',
    entityId: `export-halls-${Date.now()}`,
    summary: `Exported ${halls.length} hall records (${params.format.toUpperCase()})`,
    metadata: { format: params.format, count: halls.length },
  });

  const dateTag = new Date().toISOString().slice(0, 10);
  if (params.format === 'json') {
    return {
      content: JSON.stringify({ exportedAt: new Date().toISOString(), count: halls.length, halls }, null, 2),
      contentType: 'application/json; charset=utf-8',
      filename: `civicspaces-halls-${dateTag}.json`,
    };
  }

  const headers = [
    'ID',
    'Slug',
    'Name',
    'District/Neighborhood',
    'Address',
    'Capacity',
    'Hourly Rate (INR)',
    'Open Hour',
    'Close Hour',
    'Amenities',
    'Active',
  ];
  const rows = halls.map((h: Hall) => [
    h.id,
    h.slug,
    h.name,
    h.neighborhood,
    h.location,
    h.capacity,
    h.hourlyRate,
    h.operatingHours?.open || '',
    h.operatingHours?.close || '',
    (h.amenities || []).join('; '),
    h.isActive ? 'YES' : 'NO',
  ]);
  const csv = [headers.map(sanitizeCsvCell).join(','), ...rows.map((r) => r.map(sanitizeCsvCell).join(','))].join(
    '\n'
  );

  return {
    content: csv,
    contentType: 'text/csv; charset=utf-8',
    filename: `civicspaces-halls-${dateTag}.csv`,
  };
}

export async function exportBookingsDataset(params: {
  format: 'csv' | 'json';
  status?: BookingStatus | 'ALL';
  includePii: boolean;
  actorEmail: string;
}): Promise<{ content: string; contentType: string; filename: string }> {
  const all = await getAllBookings();
  const filtered =
    params.status && params.status !== 'ALL'
      ? all.filter((b) => b.status === params.status)
      : all;

  const sanitized: Booking[] = params.includePii
    ? filtered
    : filtered.map((b) => ({
        ...b,
        requesterEmail: maskEmail(b.requesterEmail),
        requesterPhone: maskPhone(b.requesterPhone),
      }));

  await bookingStore.recordAuditEvent({
    actorEmail: params.actorEmail,
    action: 'DATA_EXPORT_BOOKINGS',
    entityType: 'Backup',
    entityId: `export-bookings-${Date.now()}`,
    summary: `Exported ${sanitized.length} booking records (${params.format.toUpperCase()}, PII=${params.includePii ? 'INCLUDED' : 'MASKED'})`,
    metadata: {
      format: params.format,
      status: params.status || 'ALL',
      includePii: params.includePii,
      count: sanitized.length,
    },
  });

  const dateTag = new Date().toISOString().slice(0, 10);
  if (params.format === 'json') {
    return {
      content: JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          includePii: params.includePii,
          count: sanitized.length,
          bookings: sanitized,
        },
        null,
        2
      ),
      contentType: 'application/json; charset=utf-8',
      filename: `civicspaces-bookings-${dateTag}.json`,
    };
  }

  const headers = [
    'Reference',
    'Hall',
    'Event Name',
    'Event Type',
    'Status',
    'Start Time',
    'End Time',
    'Expected Attendees',
    'Requester Name',
    'Requester Email',
    'Requester Phone',
    'Created At',
  ];
  const rows = sanitized.map((b) => [
    b.referenceNumber,
    b.hallName || b.hallId,
    b.eventName,
    b.eventType,
    b.status,
    b.startTime,
    b.endTime,
    b.expectedAttendees,
    b.requesterName,
    b.requesterEmail,
    b.requesterPhone,
    b.createdAt,
  ]);
  const csv = [headers.map(sanitizeCsvCell).join(','), ...rows.map((r) => r.map(sanitizeCsvCell).join(','))].join(
    '\n'
  );

  return {
    content: csv,
    contentType: 'text/csv; charset=utf-8',
    filename: `civicspaces-bookings-${dateTag}.csv`,
  };
}

async function reconstructBackupsFromAuditLogs(includePayload: boolean): Promise<BackupSnapshotRecord[]> {
  const events = await bookingStore.getAuditEvents();
  const list: BackupSnapshotRecord[] = [];
  for (const ev of events) {
    if (ev.entityType !== 'Backup' || ev.action !== 'BACKUP_SNAPSHOT_CREATED') continue;
    const snap = ev.metadata?.backupRecord as BackupSnapshotRecord | undefined;
    if (snap?.id) {
      list.push(includePayload ? snap : { ...snap, payload: undefined });
    }
  }
  return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function listBackupSnapshots(): Promise<BackupSnapshotRecord[]> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('system_backups')
        .select('id, snapshot_code, trigger_type, created_by, record_counts, size_bytes, checksum_sha256, storage_path, created_at')
        .order('created_at', { ascending: false })
        .limit(50);
      if (!error && data) {
        return (data as unknown as DatabaseBackupRow[]).map((row) => mapBackupRow(row, false));
      }
      if (error && !isMissingTableError(error)) {
        console.error('List backups error:', error);
      }
    }
  }
  return reconstructBackupsFromAuditLogs(false);
}

export async function getBackupSnapshotById(id: string): Promise<BackupSnapshotRecord | null> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('system_backups')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (!error && data) {
        return mapBackupRow(data as unknown as DatabaseBackupRow, true);
      }
    }
  }
  const fromAudit = await reconstructBackupsFromAuditLogs(true);
  return fromAudit.find((b) => b.id === id) || null;
}

export async function createBackupSnapshot(params: {
  triggerType: 'MANUAL' | 'SCHEDULED';
  actorEmail: string;
}): Promise<BackupSnapshotRecord> {
  const [halls, bookings, maintenance, waitlist, feedback] = await Promise.all([
    getAllHallsAdmin(true),
    getAllBookings(),
    getAllMaintenance(),
    getAllWaitlistEntries(),
    getAllFeedback(),
  ]);

  const nowIso = new Date().toISOString();
  const payload: BackupSnapshotPayload = {
    version: '1.0',
    generatedAt: nowIso,
    halls,
    bookings,
    maintenance,
    waitlist,
    feedback,
  };

  const jsonString = JSON.stringify(payload);
  const checksumSha256 = crypto.createHash('sha256').update(jsonString).digest('hex');
  const sizeBytes = Buffer.byteLength(jsonString, 'utf8');
  const snapshotCode = `BKP-${nowIso.slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
  const id = `bkp-${Date.now().toString(36)}-${Math.floor(1000 + Math.random() * 9000)}`;

  const record: BackupSnapshotRecord = {
    id,
    snapshotCode,
    triggerType: params.triggerType,
    createdBy: params.actorEmail,
    recordCounts: {
      halls: halls.length,
      bookings: bookings.length,
      maintenance: maintenance.length,
      waitlist: waitlist.length,
      feedback: feedback.length,
    },
    sizeBytes,
    checksumSha256,
    storagePath: null,
    payload,
    createdAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      // Optional storage upload if bucket exists
      try {
        const storagePath = `snapshots/${snapshotCode}.json`;
        const { error: uploadErr } = await adminClient.storage
          .from('system-backups')
          .upload(storagePath, jsonString, { contentType: 'application/json', upsert: true });
        if (!uploadErr) {
          record.storagePath = storagePath;
        }
      } catch {
        // Non-blocking: DB table / audit log still holds snapshot
      }

      const { error } = await adminClient.from('system_backups').insert({
        id: record.id,
        snapshot_code: record.snapshotCode,
        trigger_type: record.triggerType,
        created_by: record.createdBy,
        record_counts: record.recordCounts,
        size_bytes: record.sizeBytes,
        checksum_sha256: record.checksumSha256,
        storage_path: record.storagePath || null,
        snapshot_payload: payload,
        created_at: record.createdAt,
      });

      if (error && !isMissingTableError(error)) {
        console.error('Insert backup error:', error);
      }
    }
  }

  await bookingStore.recordAuditEvent({
    actorEmail: params.actorEmail,
    action: 'BACKUP_SNAPSHOT_CREATED',
    entityType: 'Backup',
    entityId: record.id,
    summary: `${params.triggerType} backup ${record.snapshotCode} created (${halls.length} halls, ${bookings.length} bookings, ${maintenance.length} maintenance)`,
    metadata: { backupRecord: record },
  });

  return record;
}

export async function restoreBackupSnapshot(params: {
  payload: BackupSnapshotPayload;
  actorEmail: string;
  dryRun: boolean;
}): Promise<{
  dryRun: boolean;
  restoredCounts: { halls: number; bookings: number; maintenance: number };
  warnings: string[];
}> {
  const { payload, actorEmail, dryRun } = params;
  if (!payload || !Array.isArray(payload.halls) || !Array.isArray(payload.bookings)) {
    throw new Error('Invalid backup payload: missing halls or bookings arrays.');
  }

  const warnings: string[] = [];
  const counts = {
    halls: payload.halls.length,
    bookings: payload.bookings.length,
    maintenance: Array.isArray(payload.maintenance) ? payload.maintenance.length : 0,
  };

  if (dryRun) {
    return { dryRun: true, restoredCounts: counts, warnings };
  }

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (!adminClient) {
      throw new Error('Supabase admin client is unavailable for restore.');
    }

    if (payload.halls.length > 0) {
      const hallRows = payload.halls.map((h) => ({
        id: h.id,
        slug: h.slug,
        name: h.name,
        tagline: h.tagline,
        description: h.description,
        capacity: h.capacity,
        hourly_rate: h.hourlyRate,
        location: h.location,
        address: h.address,
        neighborhood: h.neighborhood,
        amenities: h.amenities,
        operating_hours: h.operatingHours,
        images: h.images,
        featured: h.featured,
        is_active: h.isActive,
        rules_and_policies: h.rulesAndPolicies,
      }));
      const { error } = await adminClient.from('halls').upsert(hallRows, { onConflict: 'id' });
      if (error) warnings.push(`Halls upsert warning: ${error.message}`);
    }

    if (payload.bookings.length > 0) {
      const bookingRows = payload.bookings.map((b) => ({
        id: b.id,
        reference_number: b.referenceNumber,
        hall_id: b.hallId,
        user_id: b.userId || null,
        requester_name: b.requesterName,
        requester_email: b.requesterEmail,
        requester_phone: b.requesterPhone,
        requester_org: b.requesterOrg || null,
        event_name: b.eventName,
        event_type: b.eventType,
        expected_attendees: b.expectedAttendees,
        start_time: b.startTime,
        end_time: b.endTime,
        special_requests: b.specialRequests || null,
        status: b.status,
        decision_notes: b.decisionNotes || null,
        reviewed_by: b.reviewedBy || null,
        reviewed_at: b.reviewedAt || null,
      }));
      const { error } = await adminClient.from('bookings').upsert(bookingRows, { onConflict: 'id' });
      if (error) warnings.push(`Bookings upsert warning: ${error.message}`);
    }

    if (Array.isArray(payload.maintenance) && payload.maintenance.length > 0) {
      const maintRows = payload.maintenance.map((m) => ({
        id: m.id,
        hall_id: m.hallId,
        title: m.title,
        reason: m.reason,
        start_time: m.startTime,
        end_time: m.endTime,
        status: m.status,
      }));
      const { error } = await adminClient
        .from('maintenance_windows')
        .upsert(maintRows, { onConflict: 'id' });
      if (error) warnings.push(`Maintenance upsert warning: ${error.message}`);
    }
  } else {
    warnings.push('Supabase is not configured; dry-run validated local snapshot structure.');
  }

  await bookingStore.recordAuditEvent({
    actorEmail,
    action: 'BACKUP_RESTORE_EXECUTED',
    entityType: 'Backup',
    entityId: `restore-${Date.now()}`,
    summary: `Executed backup restore (${counts.halls} halls, ${counts.bookings} bookings, ${counts.maintenance} maintenance windows)`,
    metadata: { counts, warnings },
  });

  return { dryRun: false, restoredCounts: counts, warnings };
}
