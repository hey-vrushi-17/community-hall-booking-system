'use client';

import * as React from 'react';
import {
  Users,
  Shield,
  Building,
  Calendar,
  History,
  Check,
  Search,
  Wrench,
  Clock,
} from 'lucide-react';
import { AuditEvent, Booking, Hall, MaintenanceWindow, Role, StaffMemberSummary } from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { formatDateInAppTz, formatDateTimeInAppTz, formatTimeInAppTz, getTimezoneLabel } from '@/lib/utils/timezone';

interface StaffManagementClientProps {
  initialUsers: StaffMemberSummary[];
  halls: Hall[];
  initialSchedule: {
    bookings: Booking[];
    maintenance: MaintenanceWindow[];
  };
  initialAuditEvents: AuditEvent[];
  currentAdminEmail: string;
}

type RoleFilter = 'ALL' | Role;
type ActiveTab = 'ROLES' | 'SCHEDULE' | 'AUDIT';

const ROLE_LABELS: Record<Role, string> = {
  CITIZEN: 'Customer',
  STAFF: 'Hall Staff',
  ADMIN: 'Administrator',
};

export function StaffManagementClient({
  initialUsers,
  halls,
  initialSchedule,
  initialAuditEvents,
  currentAdminEmail,
}: StaffManagementClientProps) {
  const tzLabel = getTimezoneLabel();
  const [users, setUsers] = React.useState<StaffMemberSummary[]>(initialUsers);
  const [auditEvents, setAuditEvents] = React.useState<AuditEvent[]>(initialAuditEvents);
  const [activeTab, setActiveTab] = React.useState<ActiveTab>('ROLES');
  const [roleFilter, setRoleFilter] = React.useState<RoleFilter>('ALL');
  const [searchQuery, setSearchQuery] = React.useState('');

  const [roleDrafts, setRoleDrafts] = React.useState<Record<string, Role>>(() => {
    const map: Record<string, Role> = {};
    for (const u of initialUsers) map[u.id] = u.role;
    return map;
  });

  const [editingAssignmentsFor, setEditingAssignmentsFor] = React.useState<string | null>(null);
  const [assignmentDraft, setAssignmentDraft] = React.useState<string[]>([]);
  const [scheduleStaffFilter, setScheduleStaffFilter] = React.useState<string>('ALL');
  const [scheduleHallFilter, setScheduleHallFilter] = React.useState<string>('ALL');

  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const hallNameMap = React.useMemo(() => new Map(halls.map((h) => [h.id, h.name])), [halls]);

  const refreshData = React.useCallback(async () => {
    const res = await fetch('/api/admin/staff', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data.users)) {
      setUsers(data.users);
      const nextDrafts: Record<string, Role> = {};
      for (const u of data.users as StaffMemberSummary[]) nextDrafts[u.id] = u.role;
      setRoleDrafts(nextDrafts);
    }
    if (Array.isArray(data.auditEvents)) {
      setAuditEvents(data.auditEvents);
    }
  }, []);

  const handleSaveRole = async (user: StaffMemberSummary) => {
    const nextRole = roleDrafts[user.id] || user.role;
    if (nextRole === user.role) return;
    setBusyId(user.id);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPDATE_ROLE',
          targetUserId: user.id,
          newRole: nextRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data?.error || 'Failed to update role.' });
        return;
      }
      await refreshData();
      setFeedback({
        type: 'success',
        text: `Updated ${user.email} to ${ROLE_LABELS[nextRole]}.`,
      });
    } catch {
      setFeedback({ type: 'error', text: 'Network error while updating user role.' });
    } finally {
      setBusyId(null);
    }
  };

  const openAssignmentEditor = (user: StaffMemberSummary) => {
    setEditingAssignmentsFor(user.id);
    setAssignmentDraft(user.assignedHallIds || []);
    setFeedback(null);
  };

  const toggleHallInDraft = (hallId: string) => {
    setAssignmentDraft((prev) =>
      prev.includes(hallId) ? prev.filter((id) => id !== hallId) : [...prev, hallId]
    );
  };

  const handleSaveAssignments = async (user: StaffMemberSummary) => {
    setBusyId(user.id);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ASSIGN_HALLS',
          staffUserId: user.id,
          hallIds: assignmentDraft,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data?.error || 'Failed to save hall assignments.' });
        return;
      }
      setEditingAssignmentsFor(null);
      await refreshData();
      setFeedback({
        type: 'success',
        text: `Saved hall assignments for ${user.email}.`,
      });
    } catch {
      setFeedback({ type: 'error', text: 'Network error while saving hall assignments.' });
    } finally {
      setBusyId(null);
    }
  };

  const filteredUsers = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (q) {
        return (
          u.email.toLowerCase().includes(q) ||
          u.fullName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [users, roleFilter, searchQuery]);

  const staffMembers = React.useMemo(
    () => users.filter((u) => u.role === 'STAFF'),
    [users]
  );

  const selectedStaffHallSet = React.useMemo(() => {
    if (scheduleStaffFilter === 'ALL') return null;
    const member = users.find((u) => u.id === scheduleStaffFilter);
    return new Set(member?.assignedHallIds || []);
  }, [scheduleStaffFilter, users]);

  const filteredScheduleBookings = React.useMemo(() => {
    return initialSchedule.bookings.filter((b) => {
      if (scheduleHallFilter !== 'ALL' && b.hallId !== scheduleHallFilter) return false;
      if (selectedStaffHallSet && !selectedStaffHallSet.has(b.hallId)) return false;
      return true;
    });
  }, [initialSchedule.bookings, scheduleHallFilter, selectedStaffHallSet]);

  const filteredScheduleMaintenance = React.useMemo(() => {
    return initialSchedule.maintenance.filter((m) => {
      if (scheduleHallFilter !== 'ALL' && m.hallId !== scheduleHallFilter) return false;
      if (selectedStaffHallSet && !selectedStaffHallSet.has(m.hallId)) return false;
      return true;
    });
  }, [initialSchedule.maintenance, scheduleHallFilter, selectedStaffHallSet]);

  const roleBadgeVariant = (role: Role) => {
    if (role === 'ADMIN') return 'danger';
    if (role === 'STAFF') return 'success';
    return 'neutral';
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="civic-card p-4 bg-white border border-[#E5DFD5] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase text-[#8A8275]">Administrators</span>
            <p className="text-2xl font-extrabold text-[#18283E]">
              {users.filter((u) => u.role === 'ADMIN').length}
            </p>
          </div>
          <Shield className="w-6 h-6 text-[#18283E]" />
        </div>
        <div className="civic-card p-4 bg-white border border-[#E5DFD5] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase text-[#8A8275]">Hall Staff</span>
            <p className="text-2xl font-extrabold text-[#1A3B2B]">{staffMembers.length}</p>
          </div>
          <Users className="w-6 h-6 text-[#1A3B2B]" />
        </div>
        <div className="civic-card p-4 bg-white border border-[#E5DFD5] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase text-[#8A8275]">Customers</span>
            <p className="text-2xl font-extrabold text-[#47433E]">
              {users.filter((u) => u.role === 'CITIZEN').length}
            </p>
          </div>
          <Building className="w-6 h-6 text-[#C85A32]" />
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E5DFD5] pb-3">
        <Button
          type="button"
          variant={activeTab === 'ROLES' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('ROLES')}
          className={activeTab === 'ROLES' ? 'bg-[#1A3B2B] text-white gap-1.5' : 'gap-1.5'}
        >
          <Users className="w-4 h-4" />
          <span>Roles &amp; Hall Assignments</span>
        </Button>
        <Button
          type="button"
          variant={activeTab === 'SCHEDULE' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('SCHEDULE')}
          className={activeTab === 'SCHEDULE' ? 'bg-[#1A3B2B] text-white gap-1.5' : 'gap-1.5'}
        >
          <Calendar className="w-4 h-4" />
          <span>Staff Schedule View</span>
        </Button>
        <Button
          type="button"
          variant={activeTab === 'AUDIT' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('AUDIT')}
          className={activeTab === 'AUDIT' ? 'bg-[#1A3B2B] text-white gap-1.5' : 'gap-1.5'}
        >
          <History className="w-4 h-4" />
          <span>Permission Audit History ({auditEvents.length})</span>
        </Button>
      </div>

      {feedback && (
        <Alert variant={feedback.type === 'success' ? 'success' : 'error'}>
          {feedback.text}
        </Alert>
      )}

      {activeTab === 'ROLES' && (
        <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#8A8275] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by name or email..."
                className="w-full h-10 pl-9 pr-3 rounded-md border border-[#D8CBB8] bg-[#FBF9F5] text-xs text-[#1C1917]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['ALL', 'ADMIN', 'STAFF', 'CITIZEN'] as RoleFilter[]).map((rf) => (
                <button
                  key={rf}
                  type="button"
                  onClick={() => setRoleFilter(rf)}
                  className={`px-2.5 py-1.5 rounded text-xs font-semibold border transition-colors ${
                    roleFilter === rf
                      ? 'bg-[#1A3B2B] text-white border-[#1A3B2B]'
                      : 'bg-[#FBF9F5] text-[#47433E] border-[#E5DFD5] hover:bg-[#EFECE6]'
                  }`}
                >
                  {rf === 'ALL' ? 'All Users' : ROLE_LABELS[rf]}
                </button>
              ))}
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#615B52]">
              No users match the current filter.
            </div>
          ) : (
            <div className="divide-y divide-[#E5DFD5]">
              {filteredUsers.map((u) => {
                const draftRole = roleDrafts[u.id] || u.role;
                const roleChanged = draftRole !== u.role;
                const isEditingHalls = editingAssignmentsFor === u.id;
                const isSelf = u.email.toLowerCase() === currentAdminEmail.toLowerCase();

                return (
                  <div key={u.id} className="py-4 space-y-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-[#1C1917]">{u.fullName}</span>
                          <Badge variant={roleBadgeVariant(u.role)} className="text-[10px]">
                            {ROLE_LABELS[u.role]}
                          </Badge>
                          {isSelf && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F3F5F8] text-[#18283E] border border-[#D8E1EC]">
                              You
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#615B52]">{u.email}</p>
                        {u.role === 'STAFF' && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <span className="text-[11px] font-semibold text-[#47433E]">
                              Assigned Halls:
                            </span>
                            {u.assignedHallIds.length === 0 ? (
                              <span className="text-[11px] text-[#B42318]">
                                None assigned (cannot access check-in or schedules)
                              </span>
                            ) : (
                              u.assignedHallIds.map((hid) => (
                                <span
                                  key={hid}
                                  className="text-[11px] px-2 py-0.5 rounded bg-[#EBF3EE] text-[#1A3B2B] border border-[#CDE3D5] font-medium"
                                >
                                  {hallNameMap.get(hid) || hid}
                                </span>
                              ))
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Role for ${u.email}`}
                          value={draftRole}
                          disabled={busyId === u.id}
                          onChange={(e) =>
                            setRoleDrafts((prev) => ({
                              ...prev,
                              [u.id]: e.target.value as Role,
                            }))
                          }
                          className="h-9 px-2.5 rounded-md border border-[#D8CBB8] bg-[#FBF9F5] text-xs font-semibold text-[#1C1917]"
                        >
                          <option value="CITIZEN">Customer (CITIZEN)</option>
                          <option value="STAFF">Hall Staff (STAFF)</option>
                          <option value="ADMIN">Administrator (ADMIN)</option>
                        </select>

                        <Button
                          type="button"
                          size="sm"
                          disabled={!roleChanged || busyId === u.id}
                          onClick={() => handleSaveRole(u)}
                          className="bg-[#1A3B2B] hover:bg-[#132B20] text-white text-xs h-9"
                        >
                          {busyId === u.id ? 'Saving...' : 'Save Role'}
                        </Button>

                        {u.role === 'STAFF' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              isEditingHalls
                                ? setEditingAssignmentsFor(null)
                                : openAssignmentEditor(u)
                            }
                            className="text-xs h-9 border-[#18283E] text-[#18283E]"
                          >
                            {isEditingHalls ? 'Close Halls' : 'Assign Halls'}
                          </Button>
                        )}
                      </div>
                    </div>

                    {isEditingHalls && (
                      <div className="p-4 rounded-md bg-[#FBF9F5] border border-[#D8CBB8] space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#1C1917]">
                            Select Assigned Halls for {u.fullName}
                          </span>
                          <span className="text-[11px] text-[#615B52]">
                            {assignmentDraft.length} selected
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
                          {halls.map((hall) => {
                            const checked = assignmentDraft.includes(hall.id);
                            return (
                              <label
                                key={hall.id}
                                className={`flex items-center gap-2 p-2 rounded border text-xs cursor-pointer transition-colors ${
                                  checked
                                    ? 'bg-[#EBF3EE] border-[#1A3B2B] text-[#1A3B2B] font-semibold'
                                    : 'bg-white border-[#E5DFD5] text-[#47433E]'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleHallInDraft(hall.id)}
                                  className="w-3.5 h-3.5 accent-[#1A3B2B]"
                                />
                                <span className="truncate">{hall.name}</span>
                              </label>
                            );
                          })}
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingAssignmentsFor(null)}
                            className="text-xs"
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={busyId === u.id}
                            onClick={() => handleSaveAssignments(u)}
                            className="bg-[#1A3B2B] hover:bg-[#132B20] text-white text-xs gap-1.5"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Save Hall Assignments</span>
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'SCHEDULE' && (
        <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5DFD5] pb-3">
            <div>
              <h2 className="text-base font-bold text-[#1C1917]">
                Staff Schedule View ({tzLabel})
              </h2>
              <p className="text-xs text-[#615B52]">
                Approved events and maintenance windows scoped by hall or staff assignment. Customer contact info is hidden.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Filter schedule by staff member"
                value={scheduleStaffFilter}
                onChange={(e) => setScheduleStaffFilter(e.target.value)}
                className="h-9 px-2.5 rounded-md border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
              >
                <option value="ALL">All Staff Assignments</option>
                {staffMembers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.assignedHallIds.length} halls)
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter schedule by hall"
                value={scheduleHallFilter}
                onChange={(e) => setScheduleHallFilter(e.target.value)}
                className="h-9 px-2.5 rounded-md border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
              >
                <option value="ALL">All Halls</option>
                {halls.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredScheduleBookings.length === 0 && filteredScheduleMaintenance.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#615B52]">
              No approved events or maintenance windows match this staff/hall filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#1A3B2B] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Approved Events ({filteredScheduleBookings.length})
                </h3>
                {filteredScheduleBookings.slice(0, 20).map((b) => (
                  <div
                    key={b.id}
                    className="p-3 rounded-md bg-[#FBF9F5] border border-[#E5DFD5] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#1A3B2B]">
                        {b.referenceNumber}
                      </span>
                      <Badge variant="success" className="text-[10px]">
                        APPROVED
                      </Badge>
                    </div>
                    <p className="font-bold text-[#1C1917]">{b.eventName}</p>
                    <p className="text-[#615B52]">
                      {b.hallName} &bull; {formatDateInAppTz(b.startTime)} ({formatTimeInAppTz(b.startTime)} – {formatTimeInAppTz(b.endTime)})
                    </p>
                    <p className="text-[11px] text-[#615B52]">
                      Organizer: {b.requesterName} &bull; Guests: {b.expectedAttendees}
                    </p>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#C85A32] flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5" />
                  Scheduled Maintenance ({filteredScheduleMaintenance.length})
                </h3>
                {filteredScheduleMaintenance.length === 0 ? (
                  <p className="text-xs text-[#615B52] p-3 rounded border border-dashed border-[#E5DFD5]">
                    No active maintenance windows for the selected filter.
                  </p>
                ) : (
                  filteredScheduleMaintenance.slice(0, 20).map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-md bg-[#FAEEE8] border border-[#F1CEBF] text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#1C1917]">{m.title}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white text-[#C85A32] border border-[#F1CEBF]">
                          {m.status}
                        </span>
                      </div>
                      <p className="text-[#615B52]">
                        {m.hallName} &bull; {formatDateInAppTz(m.startTime)} ({formatTimeInAppTz(m.startTime)} – {formatTimeInAppTz(m.endTime)})
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'AUDIT' && (
        <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
          <div className="border-b border-[#E5DFD5] pb-3">
            <h2 className="text-base font-bold text-[#1C1917]">
              Permission &amp; Hall Assignment Audit History
            </h2>
            <p className="text-xs text-[#615B52]">
              Immutable log of role updates and hall access assignments performed by Administrators.
            </p>
          </div>

          {auditEvents.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#615B52]">
              No permission or hall assignment changes recorded yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {auditEvents.map((ev) => (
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
                  <span className="text-[11px] text-[#615B52] block">
                    Changed by: <strong>{ev.actorEmail}</strong>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
