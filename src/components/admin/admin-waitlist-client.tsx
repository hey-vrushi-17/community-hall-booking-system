'use client';

import * as React from 'react';
import { BellRing, Search, Send, Trash2, Users } from 'lucide-react';
import { WaitlistEntry, WaitlistStatus } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';

interface AdminWaitlistClientProps {
  initialEntries: WaitlistEntry[];
}

const STATUS_BADGE_VARIANT: Record<
  WaitlistStatus,
  'warning' | 'success' | 'default' | 'danger' | 'neutral'
> = {
  WAITING: 'warning',
  NOTIFIED: 'success',
  CONVERTED: 'default',
  EXPIRED: 'neutral',
  CANCELLED: 'danger',
};

export function AdminWaitlistClient({ initialEntries }: AdminWaitlistClientProps) {
  const [entries, setEntries] = React.useState<WaitlistEntry[]>(initialEntries);
  const [statusFilter, setStatusFilter] = React.useState<WaitlistStatus | 'ALL'>('ALL');
  const [search, setSearch] = React.useState('');
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (statusFilter !== 'ALL' && e.status !== statusFilter) return false;
      if (!q) return true;
      return (
        e.hallName.toLowerCase().includes(q) ||
        e.requesterName.toLowerCase().includes(q) ||
        e.requesterEmail.toLowerCase().includes(q) ||
        e.bookingDate.includes(q)
      );
    });
  }, [entries, statusFilter, search]);

  const handleNotifyNext = async (entry: WaitlistEntry) => {
    setBusyId(entry.id);
    setFeedback(null);
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'NOTIFY_NEXT',
          hallId: entry.hallId,
          bookingDate: entry.bookingDate,
          startTime: entry.startTime,
          endTime: entry.endTime,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data?.error || 'Could not notify next user.' });
        return;
      }
      if (data.notified) {
        setEntries((prev) =>
          prev.map((item) => (item.id === data.notified.id ? data.notified : item))
        );
        setFeedback({
          type: 'success',
          text: `Notified ${data.notified.requesterEmail} for ${data.notified.hallName} on ${data.notified.bookingDate}.`,
        });
      } else {
        setFeedback({
          type: 'error',
          text: data?.message || 'Slot is not currently open or no waiting entries remain.',
        });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error while notifying waitlist.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelEntry = async (entry: WaitlistEntry) => {
    setBusyId(entry.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/waitlist?id=${encodeURIComponent(entry.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data?.error || 'Could not cancel waitlist entry.' });
        return;
      }
      setEntries((prev) =>
        prev.map((item) => (item.id === entry.id ? { ...item, status: 'CANCELLED' } : item))
      );
      setFeedback({
        type: 'success',
        text: `Removed ${entry.requesterEmail} from waitlist for ${entry.hallName}.`,
      });
    } catch {
      setFeedback({ type: 'error', text: 'Network error while cancelling entry.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="civic-card p-4 bg-white border border-[#E5DFD5] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-[#8A8275] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by hall, customer, email, or YYYY-MM-DD..."
            className="w-full h-9 pl-9 pr-3 rounded-md border border-[#CDC5B7] bg-[#FAF8F4] text-xs text-[#1C1917]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'WAITING', 'NOTIFIED', 'CONVERTED', 'EXPIRED', 'CANCELLED'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  statusFilter === st
                    ? 'bg-[#1A3B2B] text-white'
                    : 'bg-[#F3EFE8] text-[#4D4841] hover:bg-[#E5DFD5]'
                }`}
              >
                {st}
              </button>
            )
          )}
        </div>
      </div>

      {feedback && (
        <Alert variant={feedback.type === 'success' ? 'success' : 'error'}>
          {feedback.text}
        </Alert>
      )}

      {filtered.length === 0 ? (
        <div className="civic-card p-10 bg-white border border-[#E5DFD5] text-center space-y-2">
          <BellRing className="w-8 h-8 text-[#8A8275] mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#1C1917]">No waitlist entries found</p>
          <p className="text-xs text-[#615B52]">
            When customers join a waitlist for an unavailable slot, entries appear here in queue order.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((entry) => (
            <div
              key={entry.id}
              className="civic-card p-4 bg-white border border-[#E5DFD5] flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-[#1C1917]">{entry.hallName}</span>
                  <Badge variant={STATUS_BADGE_VARIANT[entry.status]}>{entry.status}</Badge>
                </div>
                <div className="text-[#4D4841]">
                  <strong>Slot:</strong> {entry.bookingDate} • {entry.startTime} – {entry.endTime}
                  {typeof entry.expectedAttendees === 'number' && (
                    <span className="inline-flex items-center gap-1 ml-3">
                      <Users className="w-3.5 h-3.5 text-[#1A3B2B]" aria-hidden="true" />
                      {entry.expectedAttendees} guests
                    </span>
                  )}
                </div>
                <div className="text-[#615B52]">
                  <strong>Customer:</strong> {entry.requesterName} ({entry.requesterEmail}
                  {entry.requesterPhone ? ` • ${entry.requesterPhone}` : ''})
                </div>
                {entry.expiresAt && entry.status === 'NOTIFIED' && (
                  <div className="text-[11px] text-[#1A3B2B] font-medium">
                    Claim window expires: {new Date(entry.expiresAt).toLocaleString()}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {entry.status === 'WAITING' && (
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={busyId === entry.id}
                    onClick={() => void handleNotifyNext(entry)}
                    className="gap-1.5 text-xs"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Check Slot &amp; Notify Next</span>
                  </Button>
                )}
                {(entry.status === 'WAITING' || entry.status === 'NOTIFIED') && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyId === entry.id}
                    onClick={() => void handleCancelEntry(entry)}
                    className="gap-1.5 text-xs text-[#B42318] border-[#FECDCA] hover:bg-[#FEF3F2]"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
