'use client';

import * as React from 'react';
import { LifeBuoy, Send } from 'lucide-react';
import { SupportTicket, SupportTicketStatus } from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { formatDateTimeInAppTz } from '@/lib/utils/timezone';

export function SupportQueueClient({ initialTickets }: { initialTickets: SupportTicket[] }) {
  const [tickets, setTickets] = React.useState<SupportTicket[]>(initialTickets);
  const [filter, setFilter] = React.useState<'ALL' | SupportTicketStatus>('ALL');
  const [draftResponses, setDraftResponses] = React.useState<Record<string, string>>({});
  const [draftStatuses, setDraftStatuses] = React.useState<Record<string, SupportTicketStatus>>({});
  const [savingId, setSavingId] = React.useState<string | null>(null);
  const [banner, setBanner] = React.useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const filtered = tickets.filter((t) => (filter === 'ALL' ? true : t.status === filter));

  const handleRespond = async (ticket: SupportTicket) => {
    const staffResponse = (draftResponses[ticket.id] ?? ticket.staffResponse ?? '').trim();
    const status = draftStatuses[ticket.id] ?? 'RESOLVED';
    if (!staffResponse) {
      setBanner({ type: 'error', text: 'Please enter a response before saving.' });
      return;
    }

    setSavingId(ticket.id);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/support', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: ticket.id, status, staffResponse }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'error', text: data?.error || 'Failed to update support ticket.' });
        return;
      }
      setTickets((prev) => prev.map((t) => (t.id === ticket.id ? data.ticket : t)));
      setBanner({
        type: 'success',
        text: `Updated ${ticket.ticketReference} (${data.ticket.status}).`,
      });
    } catch {
      setBanner({ type: 'error', text: 'Network error while updating ticket.' });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {banner && (
        <Alert variant={banner.type === 'success' ? 'success' : 'error'}>
          {banner.text}
        </Alert>
      )}

      <div className="flex flex-wrap gap-2">
        {(['ALL', 'OPEN', 'IN_REVIEW', 'RESOLVED'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-3 py-1.5 rounded text-xs font-semibold border transition-colors ${
              filter === tab
                ? 'bg-[#1A3B2B] text-white border-[#1A3B2B]'
                : 'bg-white text-[#47433E] border-[#E5DFD5] hover:bg-[#FBF9F5]'
            }`}
          >
            {tab === 'ALL'
              ? `All (${tickets.length})`
              : `${tab.replace('_', ' ')} (${tickets.filter((t) => t.status === tab).length})`}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="civic-card p-10 bg-white border border-[#E5DFD5] text-center text-xs text-[#615B52]">
          No support tickets match this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((t) => (
            <div key={t.id} className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-3 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5DFD5] pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[#1A3B2B]">{t.ticketReference}</span>
                    <span className="font-bold text-sm text-[#1C1917]">{t.subject}</span>
                    <Badge
                      variant={
                        t.status === 'RESOLVED'
                          ? 'success'
                          : t.status === 'IN_REVIEW'
                          ? 'warning'
                          : 'default'
                      }
                      className="text-[10px]"
                    >
                      {t.status}
                    </Badge>
                    {t.bookingReference && (
                      <Badge variant="default" className="text-[10px]">
                        Booking: {t.bookingReference}
                      </Badge>
                    )}
                  </div>
                  <p className="text-[#615B52] mt-0.5">
                    {t.requesterName} ({t.requesterEmail}) &bull; {t.category.replace(/_/g, ' ')} &bull;{' '}
                    {formatDateTimeInAppTz(t.createdAt)}
                  </p>
                </div>
              </div>

              <p className="text-[#47433E] bg-[#FBF9F5] p-3 rounded border border-[#E5DFD5]">
                {t.message}
              </p>

              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  aria-label={`Status for ${t.ticketReference}`}
                  value={draftStatuses[t.id] ?? t.status}
                  onChange={(e) =>
                    setDraftStatuses((prev) => ({
                      ...prev,
                      [t.id]: e.target.value as SupportTicketStatus,
                    }))
                  }
                  className="h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
                >
                  <option value="OPEN">OPEN</option>
                  <option value="IN_REVIEW">IN REVIEW</option>
                  <option value="RESOLVED">RESOLVED</option>
                </select>
                <input
                  type="text"
                  value={draftResponses[t.id] ?? t.staffResponse ?? ''}
                  onChange={(e) =>
                    setDraftResponses((prev) => ({ ...prev, [t.id]: e.target.value }))
                  }
                  placeholder="Write staff response..."
                  className="flex-1 h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={savingId === t.id}
                  onClick={() => handleRespond(t)}
                  className="h-9 bg-[#1A3B2B] hover:bg-[#132B20] text-white text-xs gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  {savingId === t.id ? 'Saving...' : 'Save Reply'}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
