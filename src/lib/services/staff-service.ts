import { AuditEvent, Booking, MaintenanceWindow, Role, StaffMemberSummary } from '@/types';
import { AdminUser } from '@/lib/auth/admin-auth';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createAdminClient } from '@/lib/supabase/server';
import { bookingStore, getAllBookings, getAllMaintenance, getAuditEvents } from '@/lib/services/booking-store';
import { getAllHallsAdmin } from '@/lib/services/hall-service';

interface FallbackStaffRecord {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  assignedHallIds: string[];
  createdAt: string;
  updatedAt: string;
}

const fallbackStaffMap = new Map<string, FallbackStaffRecord>([
  [
    'demo-admin-1',
    {
      id: 'demo-admin-1',
      email: 'admin@civic.example',
      fullName: 'Facilities Administrator',
      role: 'ADMIN',
      assignedHallIds: [],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ],
  [
    'demo-staff-1',
    {
      id: 'demo-staff-1',
      email: 'staff@civic.example',
      fullName: 'Venue Operations Staff',
      role: 'STAFF',
      assignedHallIds: ['hall-1'],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ],
]);

function isMissingStaffTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('staff_hall_assignments'))
  );
}

/**
 * Lists all registered users/staff with their role and assigned halls.
 * Intentionally omits customer phone numbers and private contact details.
 */
export async function listUsersAndStaff(): Promise<StaffMemberSummary[]> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const [{ data: profiles }, { data: authUsersData }, { data: assignments, error: assignErr }] =
        await Promise.all([
          adminClient
            .from('profiles')
            .select('id, role, full_name, created_at, updated_at')
            .order('created_at', { ascending: false }),
          adminClient.auth.admin.listUsers({ perPage: 200 }),
          adminClient.from('staff_hall_assignments').select('staff_user_id, hall_id'),
        ]);

      const emailById = new Map<string, string>();
      if (authUsersData?.users) {
        for (const u of authUsersData.users) {
          if (u.id && u.email) {
            emailById.set(u.id, u.email);
          }
        }
      }

      const hallsByStaff = new Map<string, string[]>();
      if (!assignErr && Array.isArray(assignments)) {
        for (const row of assignments as Array<{ staff_user_id: string; hall_id: string }>) {
          const list = hallsByStaff.get(row.staff_user_id) || [];
          list.push(row.hall_id);
          hallsByStaff.set(row.staff_user_id, list);
        }
      } else if (assignErr && !isMissingStaffTableError(assignErr)) {
        console.error('Failed to load staff hall assignments:', assignErr);
      }

      if (Array.isArray(profiles) && profiles.length > 0) {
        return profiles.map((p) => ({
          id: p.id,
          email: emailById.get(p.id) || `user-${p.id.slice(0, 8)}@civic.local`,
          fullName: p.full_name || 'Registered User',
          role: (p.role as Role) || 'CITIZEN',
          assignedHallIds: hallsByStaff.get(p.id) || [],
          createdAt: p.created_at,
          updatedAt: p.updated_at,
        }));
      }
    }
  }

  return Array.from(fallbackStaffMap.values());
}

/**
 * Updates a user's role. Strictly restricted to Administrators.
 */
export async function updateUserRole(params: {
  targetUserId: string;
  newRole: Role;
  actorUser: AdminUser;
}): Promise<StaffMemberSummary> {
  if (params.actorUser.role !== 'ADMIN') {
    throw new Error('Unauthorized: Only Administrators may change user roles.');
  }

  const allUsers = await listUsersAndStaff();
  const target = allUsers.find((u) => u.id === params.targetUserId);
  if (!target) {
    throw new Error('Target user profile not found.');
  }

  if (target.role === 'ADMIN' && params.newRole !== 'ADMIN') {
    const adminCount = allUsers.filter((u) => u.role === 'ADMIN').length;
    if (adminCount <= 1 || (params.actorUser.id && params.actorUser.id === target.id)) {
      throw new Error('Cannot demote the active or sole Administrator account.');
    }
  }

  const nowIso = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { error } = await adminClient
        .from('profiles')
        .update({ role: params.newRole, updated_at: nowIso })
        .eq('id', params.targetUserId);

      if (error) {
        throw new Error(error.message || 'Failed to update user role in Supabase.');
      }
    }
  } else {
    const existing = fallbackStaffMap.get(params.targetUserId);
    if (existing) {
      fallbackStaffMap.set(params.targetUserId, {
        ...existing,
        role: params.newRole,
        updatedAt: nowIso,
      });
    }
  }

  await bookingStore.recordAuditEvent({
    actorEmail: params.actorUser.email,
    action: 'STAFF_ROLE_UPDATED',
    entityType: 'Profile',
    entityId: target.id,
    summary: `Changed role for ${target.email} from ${target.role} to ${params.newRole}.`,
    metadata: {
      targetUserId: target.id,
      targetEmail: target.email,
      previousRole: target.role,
      newRole: params.newRole,
    },
  });

  return {
    ...target,
    role: params.newRole,
    updatedAt: nowIso,
  };
}

/**
 * Replaces the assigned halls for a Hall Staff member. Strictly restricted to Administrators.
 */
export async function assignStaffHalls(params: {
  staffUserId: string;
  hallIds: string[];
  actorUser: AdminUser;
  notes?: string;
}): Promise<{ staffUserId: string; assignedHallIds: string[] }> {
  if (params.actorUser.role !== 'ADMIN') {
    throw new Error('Unauthorized: Only Administrators may assign halls to staff.');
  }

  const allUsers = await listUsersAndStaff();
  const target = allUsers.find((u) => u.id === params.staffUserId);
  if (!target) {
    throw new Error('Staff user not found.');
  }
  if (target.role !== 'STAFF' && target.role !== 'ADMIN') {
    throw new Error('Hall assignments can only be saved for Hall Staff or Administrator accounts.');
  }

  const uniqueHallIds = Array.from(new Set(params.hallIds.map((id) => id.trim()).filter(Boolean)));
  const allHalls = await getAllHallsAdmin(true);
  const hallNameMap = new Map(allHalls.map((h) => [h.id, h.name]));
  const validHallIds = uniqueHallIds.filter((id) => hallNameMap.has(id));

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { error: delErr } = await adminClient
        .from('staff_hall_assignments')
        .delete()
        .eq('staff_user_id', params.staffUserId);

      if (delErr && !isMissingStaffTableError(delErr)) {
        throw new Error(delErr.message || 'Failed to update existing hall assignments.');
      }

      if (!delErr && validHallIds.length > 0) {
        const rows = validHallIds.map((hallId) => ({
          staff_user_id: params.staffUserId,
          staff_email: target.email,
          hall_id: hallId,
          assigned_by: params.actorUser.id || null,
          assigned_by_email: params.actorUser.email,
          notes: params.notes?.trim() || null,
        }));
        const { error: insErr } = await adminClient
          .from('staff_hall_assignments')
          .insert(rows);

        if (insErr) {
          throw new Error(insErr.message || 'Failed to save hall assignments.');
        }
      }
    }
  } else {
    const existing = fallbackStaffMap.get(params.staffUserId);
    if (existing) {
      fallbackStaffMap.set(params.staffUserId, {
        ...existing,
        assignedHallIds: validHallIds,
        updatedAt: new Date().toISOString(),
      });
    }
  }

  const assignedNames = validHallIds.map((id) => hallNameMap.get(id) || id);

  await bookingStore.recordAuditEvent({
    actorEmail: params.actorUser.email,
    action: 'STAFF_HALLS_ASSIGNED',
    entityType: 'Profile',
    entityId: target.id,
    summary:
      assignedNames.length > 0
        ? `Assigned ${target.email} to ${assignedNames.join(', ')}.`
        : `Cleared all hall assignments for ${target.email}.`,
    metadata: {
      staffUserId: target.id,
      staffEmail: target.email,
      hallIds: validHallIds,
      hallNames: assignedNames,
    },
  });

  return {
    staffUserId: target.id,
    assignedHallIds: validHallIds,
  };
}

/**
 * Redacts customer contact information so Hall Staff cannot view private emails or phone numbers.
 */
export function redactBookingCustomerContact(booking: Booking): Booking {
  return {
    ...booking,
    requesterEmail: 'Protected (Customer Privacy)',
    requesterPhone: 'Protected',
  };
}

/**
 * Returns approved bookings and scheduled maintenance filtered by hall assignment and privacy policy.
 */
export async function getStaffScheduleView(params: {
  actorUser: AdminUser;
  hallIdFilter?: string;
}): Promise<{
  bookings: Booking[];
  maintenance: MaintenanceWindow[];
}> {
  const [allBookings, allMaintenance] = await Promise.all([
    getAllBookings('APPROVED'),
    getAllMaintenance(),
  ]);

  const isStaffOnly = params.actorUser.role === 'STAFF';
  const assignedSet = new Set(params.actorUser.assignedHallIds || []);

  const filteredBookings = allBookings
    .filter((b) => {
      if (isStaffOnly && !assignedSet.has(b.hallId)) return false;
      if (params.hallIdFilter && b.hallId !== params.hallIdFilter) return false;
      return true;
    })
    .map((b) => (isStaffOnly ? redactBookingCustomerContact(b) : b))
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  const filteredMaintenance = allMaintenance
    .filter((m) => {
      if (m.status === 'CANCELLED') return false;
      if (isStaffOnly && !assignedSet.has(m.hallId)) return false;
      if (params.hallIdFilter && m.hallId !== params.hallIdFilter) return false;
      return true;
    })
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  return {
    bookings: filteredBookings,
    maintenance: filteredMaintenance,
  };
}

/**
 * Returns permission & role assignment audit history.
 */
export async function getPermissionAuditHistory(): Promise<AuditEvent[]> {
  const events = await getAuditEvents();
  return events.filter(
    (ev) => ev.action === 'STAFF_ROLE_UPDATED' || ev.action === 'STAFF_HALLS_ASSIGNED'
  );
}
