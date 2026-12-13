'use client';

import * as React from 'react';
import {
  Wrench,
  Plus,
  Search,
  Calendar,
  Clock,
  Building,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  X,
  Edit3,
  XCircle,
} from 'lucide-react';
import { MaintenanceWindow, Hall, Booking } from '@/types';
import { Button } from '@/components/ui/button';
import {
  formatDateInAppTz,
  formatTimeInAppTz,
  getAppTodayDateString,
  getDatePartInAppTz,
  getTimePartInAppTz,
  getTimezoneLabel,
  zonedLocalToUtcIso,
} from '@/lib/utils/timezone';

interface MaintenanceManagementClientProps {
  initialMaintenance: MaintenanceWindow[];
  halls: Hall[];
}

interface MaintenanceFormData {
  hallId: string;
  title: string;
  reason: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
}

export function MaintenanceManagementClient({
  initialMaintenance,
  halls,
}: MaintenanceManagementClientProps) {
  const todayStr = getAppTodayDateString();
  const tzLabel = getTimezoneLabel();

  const makeDefaultFormData = (): MaintenanceFormData => ({
    hallId: halls[0]?.id || '',
    title: '',
    reason: '',
    startDate: todayStr,
    startTime: '08:00',
    endDate: todayStr,
    endTime: '17:00',
  });

  const [maintenanceList, setMaintenanceList] = React.useState<MaintenanceWindow[]>(initialMaintenance);
  const [activeTab, setActiveTab] = React.useState<'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'ALL'>('ACTIVE');
  const [selectedHallFilter, setSelectedHallFilter] = React.useState<string>('ALL');
  const [searchQuery, setSearchQuery] = React.useState<string>('');

  const [isModalOpen, setIsModalOpen] = React.useState<boolean>(false);
  const [editingItem, setEditingItem] = React.useState<MaintenanceWindow | null>(null);
  const [formData, setFormData] = React.useState<MaintenanceFormData>(makeDefaultFormData);
  const [submitting, setSubmitting] = React.useState<boolean>(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [conflictBookings, setConflictBookings] = React.useState<Booking[]>([]);

  const [cancellingItem, setCancellingItem] = React.useState<MaintenanceWindow | null>(null);
  const [cancelReason, setCancelReason] = React.useState<string>('Maintenance completed early or rescheduled');
  const [cancelling, setCancelling] = React.useState<boolean>(false);

  const [feedback, setFeedback] = React.useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Emergency Closure Modal state
  const [isEmergencyModalOpen, setIsEmergencyModalOpen] = React.useState(false);
  const [emergencyHallId, setEmergencyHallId] = React.useState(halls[0]?.id || '');
  const [emergencyTitle, setEmergencyTitle] = React.useState('');
  const [emergencyReason, setEmergencyReason] = React.useState('');
  const [emergencyStartDate, setEmergencyStartDate] = React.useState(todayStr);
  const [emergencyStartTime, setEmergencyStartTime] = React.useState('00:00');
  const [emergencyEndDate, setEmergencyEndDate] = React.useState(todayStr);
  const [emergencyEndTime, setEmergencyEndTime] = React.useState('23:59');
  const [emergencyAffected, setEmergencyAffected] = React.useState<Booking[]>([]);
  const [emergencyPreviewLoading, setEmergencyPreviewLoading] = React.useState(false);
  const [emergencySubmitting, setEmergencySubmitting] = React.useState(false);
  const [emergencyError, setEmergencyError] = React.useState<string | null>(null);

  const previewEmergencyImpact = React.useCallback(
    async (hallId: string, sDate: string, sTime: string, eDate: string, eTime: string) => {
      if (!hallId || !sDate || !eDate) return;
      const startIso = zonedLocalToUtcIso(sDate, sTime);
      const endIso = zonedLocalToUtcIso(eDate, eTime);
      if (new Date(endIso) <= new Date(startIso)) {
        setEmergencyAffected([]);
        return;
      }
      setEmergencyPreviewLoading(true);
      try {
        const res = await fetch('/api/admin/emergency-closure/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ hallId, startTime: startIso, endTime: endIso }),
        });
        const data = await res.json();
        if (res.ok) {
          setEmergencyAffected(data.affectedBookings || []);
        }
      } catch {
        // ignore preview errors
      } finally {
        setEmergencyPreviewLoading(false);
      }
    },
    []
  );

  const openEmergencyModal = () => {
    const defaultHall = halls[0]?.id || '';
    setEmergencyHallId(defaultHall);
    setEmergencyTitle('');
    setEmergencyReason('');
    setEmergencyStartDate(todayStr);
    setEmergencyStartTime('00:00');
    setEmergencyEndDate(todayStr);
    setEmergencyEndTime('23:59');
    setEmergencyError(null);
    setIsEmergencyModalOpen(true);
    previewEmergencyImpact(defaultHall, todayStr, '00:00', todayStr, '23:59');
  };

  const applyEmergencyPreset = (days: number) => {
    const start = new Date(`${todayStr}T00:00:00Z`);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + days);
    const eDate = end.toISOString().slice(0, 10);
    setEmergencyStartDate(todayStr);
    setEmergencyStartTime('00:00');
    setEmergencyEndDate(eDate);
    setEmergencyEndTime('23:59');
    previewEmergencyImpact(emergencyHallId, todayStr, '00:00', eDate, '23:59');
  };

  const handleEmergencySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (emergencySubmitting) return;
    setEmergencyError(null);
    const startIso = zonedLocalToUtcIso(emergencyStartDate, emergencyStartTime);
    const endIso = zonedLocalToUtcIso(emergencyEndDate, emergencyEndTime);
    if (new Date(endIso) <= new Date(startIso)) {
      setEmergencyError('Closure end time must be after start time.');
      return;
    }

    setEmergencySubmitting(true);
    try {
      const res = await fetch('/api/admin/emergency-closure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hallId: emergencyHallId,
          title: emergencyTitle,
          reason: emergencyReason,
          startTime: startIso,
          endTime: endIso,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEmergencyError(data.error || 'Failed to activate emergency closure.');
        return;
      }
      if (data.maintenance) {
        setMaintenanceList((prev) => [data.maintenance, ...prev]);
      }
      setIsEmergencyModalOpen(false);
      setFeedback({
        type: 'success',
        message: data.message || 'Emergency closure activated and affected users notified.',
      });
    } catch {
      setEmergencyError('Network error while activating emergency closure.');
    } finally {
      setEmergencySubmitting(false);
    }
  };

  React.useEffect(() => {
    if (feedback) {
      const timer = setTimeout(() => setFeedback(null), 6000);
      return () => clearTimeout(timer);
    }
  }, [feedback]);

  const filteredList = React.useMemo(() => {
    return maintenanceList.filter((m) => {
      if (activeTab === 'ACTIVE') {
        if (m.status !== 'SCHEDULED' && m.status !== 'IN_PROGRESS') return false;
      } else if (activeTab === 'COMPLETED') {
        if (m.status !== 'COMPLETED') return false;
      } else if (activeTab === 'CANCELLED') {
        if (m.status !== 'CANCELLED') return false;
      }

      if (selectedHallFilter !== 'ALL' && m.hallId !== selectedHallFilter) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchTitle = m.title.toLowerCase().includes(q);
        const matchHall = (m.hallName || '').toLowerCase().includes(q);
        const matchReason = m.reason.toLowerCase().includes(q);
        if (!matchTitle && !matchHall && !matchReason) {
          return false;
        }
      }

      return true;
    });
  }, [maintenanceList, activeTab, selectedHallFilter, searchQuery]);

  const scheduledCount = maintenanceList.filter((m) => m.status === 'SCHEDULED').length;
  const inProgressCount = maintenanceList.filter((m) => m.status === 'IN_PROGRESS').length;
  const completedCount = maintenanceList.filter((m) => m.status === 'COMPLETED').length;
  const cancelledCount = maintenanceList.filter((m) => m.status === 'CANCELLED').length;

  const openScheduleModal = () => {
    setEditingItem(null);
    setFormData(makeDefaultFormData());
    setErrorMsg(null);
    setConflictBookings([]);
    setIsModalOpen(true);
  };

  const openEditModal = (item: MaintenanceWindow) => {
    setEditingItem(item);
    setFormData({
      hallId: item.hallId,
      title: item.title,
      reason: item.reason,
      startDate: getDatePartInAppTz(item.startTime),
      startTime: getTimePartInAppTz(item.startTime),
      endDate: getDatePartInAppTz(item.endTime),
      endTime: getTimePartInAppTz(item.endTime),
    });
    setErrorMsg(null);
    setConflictBookings([]);
    setIsModalOpen(true);
  };

  const submitMaintenance = async (allowOverlapWithApproved = false) => {
    setErrorMsg(null);
    setConflictBookings([]);
    setSubmitting(true);

    try {
      const startIso = zonedLocalToUtcIso(formData.startDate, formData.startTime);
      const endIso = zonedLocalToUtcIso(formData.endDate, formData.endTime);

      if (new Date(startIso) >= new Date(endIso)) {
        throw new Error('Maintenance end time must occur strictly after start time.');
      }

      const payload = {
        hallId: formData.hallId,
        title: formData.title.trim(),
        reason: formData.reason.trim(),
        startTime: startIso,
        endTime: endIso,
        allowOverlapWithApproved,
      };

      if (editingItem) {
        const res = await fetch(`/api/admin/maintenance/${editingItem.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          if (data.conflicts && data.conflicts.length > 0) {
            setConflictBookings(data.conflicts);
          }
          throw new Error(data.error || 'Failed to update maintenance window');
        }

        setMaintenanceList((prev) =>
          prev.map((m) => (m.id === editingItem.id ? data.maintenance : m))
        );
        setFeedback({
          type: 'success',
          message: `Maintenance window "${data.maintenance.title}" updated successfully.`,
        });
      } else {
        const res = await fetch('/api/admin/maintenance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          if (data.conflicts && data.conflicts.length > 0) {
            setConflictBookings(data.conflicts);
          }
          throw new Error(data.error || 'Failed to schedule maintenance window');
        }

        setMaintenanceList((prev) => [data.maintenance, ...prev]);
        setFeedback({
          type: 'success',
          message:
            data.message ||
            `Maintenance "${data.maintenance.title}" scheduled. Public booking calendar updated.`,
        });
      }

      setIsModalOpen(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An unexpected error occurred.';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitMaintenance(false);
  };

  const handleCancelConfirm = async () => {
    if (!cancellingItem) return;
    setCancelling(true);

    try {
      const res = await fetch(`/api/admin/maintenance/${cancellingItem.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: cancelReason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to cancel maintenance window');

      setMaintenanceList((prev) =>
        prev.map((m) => (m.id === cancellingItem.id ? data.maintenance : m))
      );
      setFeedback({
        type: 'success',
        message: `Maintenance window cancelled. Time slots for "${cancellingItem.hallName}" are immediately restored on public calendars.`,
      });
      setCancellingItem(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to cancel maintenance window.';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`p-4 rounded-md border flex items-center justify-between transition-all ${
            feedback.type === 'success'
              ? 'bg-[#E8F3EE] border-[#B7DDC9] text-[#1A3B2B]'
              : 'bg-[#FDF2F0] border-[#F8C9C4] text-[#B42318]'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0" />
            )}
            <span className="text-sm font-medium">{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-stone-500 hover:text-stone-800 text-xs font-semibold px-2 py-1"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-lg border border-[#E5DFD5] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-[#615B52]">
              Active Work
            </span>
            <AlertTriangle className="w-4 h-4 text-[#C85A32]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#C85A32]">{inProgressCount}</span>
            <span className="text-xs text-[#615B52]">in progress</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-[#E5DFD5] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-[#615B52]">
              Upcoming Scheduled
            </span>
            <Clock className="w-4 h-4 text-[#18283E]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#18283E]">{scheduledCount}</span>
            <span className="text-xs text-[#615B52]">pending start</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-[#E5DFD5] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-[#615B52]">
              Completed
            </span>
            <CheckCircle2 className="w-4 h-4 text-[#1A3B2B]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#1A3B2B]">{completedCount}</span>
            <span className="text-xs text-[#615B52]">closed windows</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-[#E5DFD5] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-[#615B52]">
              Cancelled
            </span>
            <XCircle className="w-4 h-4 text-[#989082]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#615B52]">{cancelledCount}</span>
            <span className="text-xs text-[#615B52]">released slots</span>
          </div>
        </div>
      </div>

      <div className="bg-white p-4 rounded-lg border border-[#E5DFD5] flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="flex flex-1 flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#989082]" />
            <input
              type="text"
              placeholder="Search maintenance title, reason, or venue..."
              aria-label="Search maintenance windows"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm bg-[#FBF9F5] border border-[#E5DFD5] rounded-md focus:outline-none focus:ring-1 focus:ring-[#1A3B2B]"
            />
          </div>

          <select
            value={selectedHallFilter}
            onChange={(e) => setSelectedHallFilter(e.target.value)}
            aria-label="Filter maintenance by facility"
            className="text-xs py-2 px-3 bg-[#FBF9F5] border border-[#E5DFD5] rounded-md text-[#1C1917] focus:outline-none focus:ring-1 focus:ring-[#1A3B2B]"
          >
            <option value="ALL">All Facilities</option>
            {halls.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 bg-[#FBF9F5] p-1 rounded-md border border-[#E5DFD5]">
            {([
              { key: 'ACTIVE', label: `Upcoming (${scheduledCount + inProgressCount})` },
              { key: 'COMPLETED', label: `Done (${completedCount})` },
              { key: 'CANCELLED', label: `Cancelled (${cancelledCount})` },
              { key: 'ALL', label: `All (${maintenanceList.length})` },
            ] as const).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors ${
                  activeTab === tab.key
                    ? 'bg-white text-[#18283E] shadow-xs font-semibold'
                    : 'text-[#615B52] hover:text-[#1C1917]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            onClick={openEmergencyModal}
            className="bg-[#B42318] hover:bg-[#912018] text-white flex items-center justify-center gap-2"
          >
            <AlertTriangle className="w-4 h-4" />
            <span>Emergency Closure</span>
          </Button>
          <Button
            onClick={openScheduleModal}
            className="bg-[#1A3B2B] hover:bg-[#142e22] text-white flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Schedule Maintenance</span>
          </Button>
        </div>
      </div>

      {filteredList.length === 0 ? (
        <div className="bg-white rounded-lg border border-[#E5DFD5] p-12 text-center space-y-3">
          <Wrench className="w-12 h-12 text-[#989082] mx-auto opacity-50" />
          <h3 className="text-base font-semibold text-[#1C1917]">No maintenance schedules found</h3>
          <p className="text-sm text-[#615B52] max-w-md mx-auto">
            {searchQuery
              ? `No records matched your search query "${searchQuery}".`
              : 'There are no maintenance closures in this category.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredList.map((item) => {
            const isCancelled = item.status === 'CANCELLED';
            const isCompleted = item.status === 'COMPLETED';

            return (
              <div
                key={item.id}
                className={`bg-white rounded-lg border p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 transition-all hover:border-[#CDC5B8] ${
                  isCancelled ? 'opacity-70 bg-[#FAF8F5] border-[#E5DFD5]' : 'border-[#E5DFD5]'
                }`}
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-base text-[#1C1917]">{item.title}</span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${
                        item.status === 'IN_PROGRESS'
                          ? 'bg-[#FDF2F0] text-[#C85A32] border border-[#F8C9C4]'
                          : item.status === 'SCHEDULED'
                          ? 'bg-[#EBF1F5] text-[#18283E] border border-[#D5E1E9]'
                          : item.status === 'COMPLETED'
                          ? 'bg-[#E8F3EE] text-[#1A3B2B] border border-[#B7DDC9]'
                          : 'bg-[#F3F1ED] text-[#989082] border border-[#E5DFD5]'
                      }`}
                    >
                      {item.status.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1A3B2B]">
                    <Building className="w-3.5 h-3.5" />
                    <span>{item.hallName || 'Community Hall'}</span>
                  </div>

                  <p className="text-xs text-[#615B52] max-w-2xl leading-relaxed">
                    {item.reason}
                  </p>

                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#615B52]">
                    <div className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#989082]" />
                      <span>{formatDateInAppTz(item.startTime)}</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#989082]" />
                      <span>
                        {formatTimeInAppTz(item.startTime)} – {formatTimeInAppTz(item.endTime)} ({tzLabel})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end md:self-center">
                  {!isCancelled && !isCompleted && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditModal(item)}
                        className="h-8 text-xs flex items-center gap-1 text-[#1C1917] border-[#E5DFD5] bg-white hover:bg-[#F3F1ED]"
                      >
                        <Edit3 className="w-3 h-3" />
                        Edit
                      </Button>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setCancellingItem(item);
                          setCancelReason('Work completed ahead of schedule / cancelled');
                        }}
                        className="h-8 text-xs flex items-center gap-1 text-[#B42318] border-[#F8C9C4] bg-white hover:bg-[#FDF2F0]"
                      >
                        <XCircle className="w-3 h-3" />
                        Cancel Window
                      </Button>
                    </>
                  )}
                  {isCancelled && (
                    <span className="text-xs italic text-[#989082]">
                      Window cancelled (slots restored)
                    </span>
                  )}
                  {isCompleted && (
                    <span className="text-xs text-[#1A3B2B] font-medium flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Completed
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white rounded-lg border border-[#E5DFD5] shadow-xl w-full max-w-xl my-8">
            <div className="p-5 border-b border-[#E5DFD5] flex items-center justify-between bg-[#FBF9F5]">
              <div>
                <h3 className="text-lg font-bold text-[#1C1917]">
                  {editingItem ? 'Edit Maintenance Closure' : 'Schedule Facility Maintenance'}
                </h3>
                <p className="text-xs text-[#615B52]">
                  Times entered in {tzLabel}. Maintenance windows immediately block public availability.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="text-[#989082] hover:text-[#1C1917] p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="m-5 p-4 rounded bg-[#FDF2F0] border border-[#F8C9C4] text-[#B42318] text-xs space-y-2">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>

                {conflictBookings.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-[#F8C9C4] space-y-1 text-[#1C1917]">
                    <p className="font-semibold text-xs text-[#B42318]">
                      Conflicting Approved Reservations ({conflictBookings.length}):
                    </p>
                    <ul className="list-disc pl-5 space-y-1 text-xs">
                      {conflictBookings.map((c) => (
                        <li key={c.id}>
                          <strong>{c.referenceNumber}</strong>: {c.eventName} (
                          {formatTimeInAppTz(c.startTime)} – {formatTimeInAppTz(c.endTime)})
                        </li>
                      ))}
                    </ul>
                    {!editingItem && (
                      <div className="pt-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={submitting}
                          onClick={() => submitMaintenance(true)}
                          className="bg-[#C85A32] hover:bg-[#A63F1B] text-white text-xs"
                        >
                          {submitting
                            ? 'Scheduling & Notifying...'
                            : `Schedule Closure & Notify ${conflictBookings.length} Affected User(s)`}
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="p-5 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1C1917]">Facility Venue *</label>
                <select
                  required
                  value={formData.hallId}
                  onChange={(e) => setFormData({ ...formData, hallId: e.target.value })}
                  className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded focus:outline-none focus:ring-1 focus:ring-[#1A3B2B]"
                >
                  {halls.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.location})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1C1917]">Scope of Work / Title *</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. HVAC Compressor Overhaul & Duct Inspection"
                  className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded focus:outline-none focus:ring-1 focus:ring-[#1A3B2B]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1C1917]">Operational Notes / Reason *</label>
                <textarea
                  required
                  rows={3}
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded focus:outline-none focus:ring-1 focus:ring-[#1A3B2B]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#1C1917]">Start Date *</label>
                  <input
                    type="date"
                    required
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#1C1917]">Start Time ({tzLabel}) *</label>
                  <input
                    type="time"
                    required
                    value={formData.startTime}
                    onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                    className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#1C1917]">End Date *</label>
                  <input
                    type="date"
                    required
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#1C1917]">End Time ({tzLabel}) *</label>
                  <input
                    type="time"
                    required
                    value={formData.endTime}
                    onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                    className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded"
                  />
                </div>
              </div>

              <div className="p-4 border-t border-[#E5DFD5] bg-[#FBF9F5] flex items-center justify-end gap-3 -mx-5 -mb-5 mt-6">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsModalOpen(false)}
                  disabled={submitting}
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-[#1A3B2B] hover:bg-[#142e22] text-white text-xs px-5"
                >
                  {submitting
                    ? 'Saving...'
                    : editingItem
                    ? 'Update Maintenance'
                    : 'Schedule Closure'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isEmergencyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl border border-[#FECDCA] shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#FECDCA] bg-[#FEF3F2]">
              <h3 className="text-base font-bold text-[#912018] flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                <span>Emergency Facility Closure</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsEmergencyModalOpen(false)}
                className="text-[#912018] hover:text-[#1C1917]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEmergencySubmit} className="p-6 space-y-4 text-xs">
              {emergencyError && (
                <div className="p-3 rounded-md bg-[#FEF3F2] border border-[#FECDCA] text-[#B42318]">
                  {emergencyError}
                </div>
              )}

              <div>
                <label className="block font-semibold text-[#1C1917] mb-1">
                  Affected Community Hall *
                </label>
                <select
                  required
                  value={emergencyHallId}
                  onChange={(e) => {
                    const nextHall = e.target.value;
                    setEmergencyHallId(nextHall);
                    previewEmergencyImpact(
                      nextHall,
                      emergencyStartDate,
                      emergencyStartTime,
                      emergencyEndDate,
                      emergencyEndTime
                    );
                  }}
                  className="w-full p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded-md text-[#1C1917]"
                >
                  {halls.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.neighborhood})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-[#615B52]">Quick Duration:</span>
                <button
                  type="button"
                  onClick={() => applyEmergencyPreset(0)}
                  className="px-2 py-1 rounded border border-[#E5DFD5] bg-[#FBF9F5] hover:bg-white text-[11px] font-medium"
                >
                  Rest of Today
                </button>
                <button
                  type="button"
                  onClick={() => applyEmergencyPreset(1)}
                  className="px-2 py-1 rounded border border-[#E5DFD5] bg-[#FBF9F5] hover:bg-white text-[11px] font-medium"
                >
                  2 Days
                </button>
                <button
                  type="button"
                  onClick={() => applyEmergencyPreset(3)}
                  className="px-2 py-1 rounded border border-[#E5DFD5] bg-[#FBF9F5] hover:bg-white text-[11px] font-medium"
                >
                  4 Days
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#1C1917] mb-1">
                    Start Date ({tzLabel})
                  </label>
                  <input
                    type="date"
                    required
                    value={emergencyStartDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEmergencyStartDate(val);
                      previewEmergencyImpact(
                        emergencyHallId,
                        val,
                        emergencyStartTime,
                        emergencyEndDate,
                        emergencyEndTime
                      );
                    }}
                    className="w-full p-2 bg-[#FBF9F5] border border-[#E5DFD5] rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#1C1917] mb-1">Start Time</label>
                  <input
                    type="time"
                    required
                    value={emergencyStartTime}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEmergencyStartTime(val);
                      previewEmergencyImpact(
                        emergencyHallId,
                        emergencyStartDate,
                        val,
                        emergencyEndDate,
                        emergencyEndTime
                      );
                    }}
                    className="w-full p-2 bg-[#FBF9F5] border border-[#E5DFD5] rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#1C1917] mb-1">
                    End Date ({tzLabel})
                  </label>
                  <input
                    type="date"
                    required
                    value={emergencyEndDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEmergencyEndDate(val);
                      previewEmergencyImpact(
                        emergencyHallId,
                        emergencyStartDate,
                        emergencyStartTime,
                        val,
                        emergencyEndTime
                      );
                    }}
                    className="w-full p-2 bg-[#FBF9F5] border border-[#E5DFD5] rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#1C1917] mb-1">End Time</label>
                  <input
                    type="time"
                    required
                    value={emergencyEndTime}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEmergencyEndTime(val);
                      previewEmergencyImpact(
                        emergencyHallId,
                        emergencyStartDate,
                        emergencyStartTime,
                        emergencyEndDate,
                        val
                      );
                    }}
                    className="w-full p-2 bg-[#FBF9F5] border border-[#E5DFD5] rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#1C1917] mb-1">
                  Emergency Closure Title *
                </label>
                <input
                  type="text"
                  required
                  value={emergencyTitle}
                  onChange={(e) => setEmergencyTitle(e.target.value)}
                  placeholder="e.g., Water Main Break / Electrical Outage"
                  className="w-full p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded-md"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#1C1917] mb-1">
                  Public Notice &amp; Reason *
                </label>
                <textarea
                  required
                  rows={2}
                  value={emergencyReason}
                  onChange={(e) => setEmergencyReason(e.target.value)}
                  placeholder="Explain why the facility is closed and advise affected users to reschedule or choose an alternate venue."
                  className="w-full p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded-md"
                />
              </div>

              <div className="p-3 rounded-md bg-[#FBF9F5] border border-[#E5DFD5] space-y-2">
                <div className="flex items-center justify-between font-bold text-[#1C1917]">
                  <span>
                    Affected Bookings ({emergencyAffected.length})
                  </span>
                  {emergencyPreviewLoading && (
                    <span className="text-[11px] font-normal text-[#615B52]">Checking...</span>
                  )}
                </div>
                {emergencyAffected.length === 0 ? (
                  <p className="text-[11px] text-[#615B52]">
                    No approved or pending bookings overlap this closure window.
                  </p>
                ) : (
                  <ul className="max-h-36 overflow-y-auto divide-y divide-[#E5DFD5] bg-white rounded border border-[#E5DFD5]">
                    {emergencyAffected.map((b) => (
                      <li key={b.id} className="p-2 flex items-center justify-between gap-2 text-[11px]">
                        <div>
                          <span className="font-mono font-bold text-[#1A3B2B]">
                            {b.referenceNumber}
                          </span>{' '}
                          <span className="font-semibold text-[#1C1917]">{b.eventName}</span>
                          <div className="text-[#615B52]">
                            {b.requesterName} ({b.requesterEmail}) &bull; {formatDateInAppTz(b.startTime)}
                          </div>
                        </div>
                        <span className="px-1.5 py-0.5 rounded bg-[#FAEEE8] text-[#9A3412] font-semibold text-[10px]">
                          {b.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5DFD5]">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEmergencyModalOpen(false)}
                  disabled={emergencySubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={emergencySubmitting}
                  className="bg-[#B42318] hover:bg-[#912018] text-white"
                >
                  {emergencySubmitting
                    ? 'Closing Hall & Notifying...'
                    : `Close Hall & Notify (${emergencyAffected.length})`}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {cancellingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-lg border border-[#E5DFD5] shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full bg-[#FDF2F0] text-[#B42318]">
                <XCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#1C1917]">Cancel Maintenance Window</h3>
                <p className="text-xs text-[#615B52]">{cancellingItem.title}</p>
              </div>
            </div>

            <p className="text-xs text-[#615B52] leading-relaxed">
              Cancelling this maintenance window immediately restores the scheduled time slots for{' '}
              <strong>{cancellingItem.hallName}</strong> on public availability calendars.
            </p>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1C1917]">Cancellation Reason</label>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full text-xs p-2 bg-[#FBF9F5] border border-[#E5DFD5] rounded"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E5DFD5]">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCancellingItem(null)}
                disabled={cancelling}
                className="text-xs"
              >
                Keep Window
              </Button>
              <Button
                size="sm"
                onClick={handleCancelConfirm}
                disabled={cancelling}
                className="bg-[#B42318] hover:bg-[#912018] text-white text-xs"
              >
                {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
