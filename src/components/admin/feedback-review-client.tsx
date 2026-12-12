'use client';

import * as React from 'react';
import { Star, MessageSquareText, Send, CheckCircle2 } from 'lucide-react';
import { EventFeedback } from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';

interface FeedbackReviewClientProps {
  initialFeedback: EventFeedback[];
}

export function FeedbackReviewClient({ initialFeedback }: FeedbackReviewClientProps) {
  const [items, setItems] = React.useState<EventFeedback[]>(initialFeedback);
  const [filter, setFilter] = React.useState<'ALL' | 'NEEDS_RESPONSE' | 'RESPONDED'>('ALL');
  const [draftResponses, setDraftResponses] = React.useState<Record<string, string>>({});
  const [savingId, setSavingId] = React.useState<string | null>(null);
  const [banner, setBanner] = React.useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const avg = (getter: (f: EventFeedback) => number) => {
    if (items.length === 0) return '—';
    return (items.reduce((acc, f) => acc + getter(f), 0) / items.length).toFixed(1);
  };

  const filtered = items.filter((f) => {
    if (filter === 'NEEDS_RESPONSE') return !f.adminResponse;
    if (filter === 'RESPONDED') return Boolean(f.adminResponse);
    return true;
  });

  const handleSendResponse = async (feedbackId: string) => {
    const text = (draftResponses[feedbackId] ?? '').trim();
    if (!text) return;
    setSavingId(feedbackId);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feedbackId, adminResponse: text }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'error', text: data?.error || 'Failed to save response.' });
        return;
      }
      setItems((prev) =>
        prev.map((item) => (item.id === feedbackId ? data.feedback : item))
      );
      setBanner({
        type: 'success',
        text: data.emailSent
          ? 'Response saved and emailed to the booker.'
          : 'Response saved to the feedback record.',
      });
    } catch {
      setBanner({ type: 'error', text: 'Network error while saving response.' });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="civic-card p-4 bg-white border border-[#E5DFD5]">
          <span className="block text-[11px] font-semibold uppercase text-[#615B52]">Total Reviews</span>
          <span className="text-2xl font-bold text-[#1C1917]">{items.length}</span>
        </div>
        <div className="civic-card p-4 bg-white border border-[#E5DFD5]">
          <span className="block text-[11px] font-semibold uppercase text-[#615B52]">Cleanliness</span>
          <span className="text-2xl font-bold text-[#1A3B2B]">{avg((f) => f.cleanlinessRating)}/5</span>
        </div>
        <div className="civic-card p-4 bg-white border border-[#E5DFD5]">
          <span className="block text-[11px] font-semibold uppercase text-[#615B52]">Accessibility</span>
          <span className="text-2xl font-bold text-[#1A3B2B]">{avg((f) => f.accessibilityRating)}/5</span>
        </div>
        <div className="civic-card p-4 bg-white border border-[#E5DFD5]">
          <span className="block text-[11px] font-semibold uppercase text-[#615B52]">Facilities</span>
          <span className="text-2xl font-bold text-[#1A3B2B]">{avg((f) => f.facilitiesRating)}/5</span>
        </div>
        <div className="civic-card p-4 bg-white border border-[#E5DFD5]">
          <span className="block text-[11px] font-semibold uppercase text-[#615B52]">Booking Process</span>
          <span className="text-2xl font-bold text-[#1A3B2B]">{avg((f) => f.bookingProcessRating)}/5</span>
        </div>
      </div>

      {banner && (
        <Alert variant={banner.type === 'success' ? 'success' : 'error'}>
          {banner.text}
        </Alert>
      )}

      {/* Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5">
          {(['ALL', 'NEEDS_RESPONSE', 'RESPONDED'] as const).map((tab) => (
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
                ? `All (${items.length})`
                : tab === 'NEEDS_RESPONSE'
                ? `Needs Response (${items.filter((f) => !f.adminResponse).length})`
                : `Responded (${items.filter((f) => Boolean(f.adminResponse)).length})`}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="civic-card p-10 bg-white border border-[#E5DFD5] text-center text-xs text-[#615B52]">
          No feedback entries match this filter yet.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((f) => (
            <div key={f.id} className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 border-b border-[#E5DFD5] pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#1A3B2B]">
                      {f.referenceNumber}
                    </span>
                    <span className="font-bold text-sm text-[#1C1917]">{f.eventName}</span>
                    <Badge variant={f.adminResponse ? 'success' : 'warning'} className="text-[10px]">
                      {f.adminResponse ? 'Responded' : 'Awaiting Response'}
                    </Badge>
                  </div>
                  <p className="text-xs text-[#615B52] mt-0.5">
                    {f.hallName} &bull; {f.requesterName} ({f.requesterEmail}) &bull;{' '}
                    {new Date(f.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#FAEEE8] text-[#A63F1B] text-xs font-bold shrink-0">
                  <Star className="w-3.5 h-3.5 fill-[#C85A32] text-[#C85A32]" />
                  <span>{f.overallRating.toFixed(1)} / 5</span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="p-2 rounded bg-[#FBF9F5] border border-[#E5DFD5]">
                  Cleanliness: <strong>{f.cleanlinessRating}/5</strong>
                </div>
                <div className="p-2 rounded bg-[#FBF9F5] border border-[#E5DFD5]">
                  Accessibility: <strong>{f.accessibilityRating}/5</strong>
                </div>
                <div className="p-2 rounded bg-[#FBF9F5] border border-[#E5DFD5]">
                  Facilities: <strong>{f.facilitiesRating}/5</strong>
                </div>
                <div className="p-2 rounded bg-[#FBF9F5] border border-[#E5DFD5]">
                  Booking Process: <strong>{f.bookingProcessRating}/5</strong>
                </div>
              </div>

              {f.comments && (
                <div className="p-3 rounded bg-[#FBF9F5] border border-[#E5DFD5] text-xs text-[#47433E]">
                  {f.comments}
                </div>
              )}

              {f.adminResponse && (
                <div className="p-3 rounded bg-[#EBF3EE] border border-[#CDE3D5] text-xs text-[#1A3B2B] space-y-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Staff Response ({f.respondedBy || 'Admin'})</span>
                  </div>
                  <p>{f.adminResponse}</p>
                </div>
              )}

              <div className="space-y-2 pt-1">
                <label className="block text-xs font-semibold text-[#47433E]">
                  {f.adminResponse ? 'Update Response' : 'Write Response'}
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <textarea
                    rows={2}
                    value={draftResponses[f.id] ?? f.adminResponse ?? ''}
                    onChange={(e) =>
                      setDraftResponses((prev) => ({ ...prev, [f.id]: e.target.value }))
                    }
                    placeholder="Thank the organizer or explain follow-up actions taken..."
                    className="flex-1 p-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs text-[#1C1917]"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={savingId === f.id}
                    onClick={() => handleSendResponse(f.id)}
                    className="bg-[#1A3B2B] hover:bg-[#132B20] text-white gap-1.5 self-end sm:self-stretch"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {savingId === f.id ? 'Sending...' : 'Send Response'}
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
