'use client';

import * as React from 'react';
import {
  QrCode,
  Search,
  CheckCircle2,
  ClipboardCheck,
  Camera,
  CameraOff,
  Plus,
  Trash2,
  Clock,
  Building,
  User,
  ListChecks,
} from 'lucide-react';
import { Booking, BookingCheckInRecord, CheckInStatus, FollowUpTask } from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { formatDateInAppTz, formatTimeInAppTz, getTimezoneLabel } from '@/lib/utils/timezone';

interface CheckInItem {
  booking: Booking;
  checkIn: BookingCheckInRecord;
}

interface CheckInWindowInfo {
  canCheckIn: boolean;
  reason: string | null;
}

interface CheckInConsoleProps {
  initialItems: CheckInItem[];
  initialQuery?: string;
}

function getClientWindowInfo(booking: Booking): CheckInWindowInfo {
  if (booking.status !== 'APPROVED') {
    return {
      canCheckIn: false,
      reason: `Booking status is ${booking.status} (must be APPROVED).`,
    };
  }
  const nowMs = Date.now();
  const startMs = new Date(booking.startTime).getTime();
  const endMs = new Date(booking.endTime).getTime();
  const windowStart = startMs - 120 * 60_000;
  const windowEnd = endMs + 60 * 60_000;
  if (nowMs < windowStart) {
    return {
      canCheckIn: false,
      reason: `Check-in opens 120 minutes before the event (${formatTimeInAppTz(new Date(windowStart).toISOString())}).`,
    };
  }
  if (nowMs > windowEnd) {
    return {
      canCheckIn: false,
      reason: 'Check-in window closed 60 minutes after the scheduled event end time.',
    };
  }
  return { canCheckIn: true, reason: null };
}

type FilterTab = 'ALL' | CheckInStatus;

export function CheckInConsole({ initialItems, initialQuery }: CheckInConsoleProps) {
  const tzLabel = getTimezoneLabel();
  const [items, setItems] = React.useState<CheckInItem[]>(initialItems);
  const [lookupInput, setLookupInput] = React.useState(initialQuery || '');
  const [lookupError, setLookupError] = React.useState<string | null>(null);
  const [isLookingUp, setIsLookingUp] = React.useState(false);

  const [selected, setSelected] = React.useState<{
    booking: Booking;
    checkIn: BookingCheckInRecord;
    detectedVia: 'REFERENCE' | 'QR_CODE' | 'LIST';
    windowStatus?: CheckInWindowInfo;
  } | null>(() =>
    initialItems[0]
      ? {
          booking: initialItems[0].booking,
          checkIn: initialItems[0].checkIn,
          detectedVia: 'LIST',
        }
      : null
  );

  // Check-in & Inspection form state
  const [checkInNotes, setCheckInNotes] = React.useState(initialItems[0]?.checkIn.checkInNotes || '');
  const [hallInspected, setHallInspected] = React.useState(
    Boolean(initialItems[0]?.checkIn.hallInspected)
  );
  const [inspectionSummary, setInspectionSummary] = React.useState(
    initialItems[0]?.checkIn.inspectionSummary || ''
  );
  const [followUpTasks, setFollowUpTasks] = React.useState<FollowUpTask[]>(
    initialItems[0]?.checkIn.followUpTasks || []
  );
  const [newTaskTitle, setNewTaskTitle] = React.useState('');
  const [newTaskAssignee, setNewTaskAssignee] = React.useState('');
  const [newTaskDueDate, setNewTaskDueDate] = React.useState('');

  const [actionBusy, setActionBusy] = React.useState(false);
  const [actionMessage, setActionMessage] = React.useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [filterTab, setFilterTab] = React.useState<FilterTab>('ALL');

  // Camera QR Scanner state
  const [scannerOpen, setScannerOpen] = React.useState(false);
  const [scannerError, setScannerError] = React.useState<string | null>(null);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);

  const syncFormFromRecord = React.useCallback((rec: BookingCheckInRecord) => {
    setCheckInNotes(rec.checkInNotes || '');
    setHallInspected(rec.hallInspected);
    setInspectionSummary(rec.inspectionSummary || '');
    setFollowUpTasks(rec.followUpTasks || []);
    setActionMessage(null);
  }, []);

  const stopCamera = React.useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScannerOpen(false);
  }, []);

  React.useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const updateItemInList = (updatedCheckIn: BookingCheckInRecord) => {
    setItems((prev) =>
      prev.map((it) =>
        it.booking.id === updatedCheckIn.bookingId
          ? { ...it, checkIn: updatedCheckIn }
          : it
      )
    );
    setSelected((prev) =>
      prev && prev.booking.id === updatedCheckIn.bookingId
        ? { ...prev, checkIn: updatedCheckIn }
        : prev
    );
  };

  const handleLookup = async (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) return;
    setLookupError(null);
    setActionMessage(null);
    setIsLookingUp(true);
    try {
      const res = await fetch(`/api/admin/check-in?q=${encodeURIComponent(trimmed)}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) {
        setSelected(null);
        setLookupError(
          res.status === 404
            ? `Invalid or unknown booking reference/QR code ("${trimmed}"). No matching booking exists in Supabase.`
            : data?.error || 'Booking not found.'
        );
        return;
      }
      setSelected({
        booking: data.booking,
        checkIn: data.checkIn,
        detectedVia: data.detectedVia || 'REFERENCE',
        windowStatus: data.windowStatus,
      });
      syncFormFromRecord(data.checkIn);
    } catch {
      setLookupError('Network error while verifying booking.');
    } finally {
      setIsLookingUp(false);
    }
  };

  React.useEffect(() => {
    if (!initialQuery) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/admin/check-in?q=${encodeURIComponent(initialQuery)}`, {
          cache: 'no-store',
        });
        const data = await res.json();
        if (!cancelled && res.ok && data.booking && data.checkIn) {
          setSelected({
            booking: data.booking,
            checkIn: data.checkIn,
            detectedVia: data.detectedVia || 'QR_CODE',
            windowStatus: data.windowStatus,
          });
          syncFormFromRecord(data.checkIn);
        }
      } catch {
        // Ignore initial auto-lookup network error
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialQuery, syncFormFromRecord]);

  const startQrScanner = async () => {
    setScannerError(null);
    const BarcodeDetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
        };
      }
    ).BarcodeDetector;

    if (!BarcodeDetectorCtor) {
      setScannerError(
        'Live camera QR scanning is not supported in this browser. Paste the QR code payload or enter the booking reference above.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setScannerOpen(true);

      requestAnimationFrame(async () => {
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);

        const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
        const scanLoop = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            const raw = codes[0]?.rawValue?.trim();
            if (raw) {
              setLookupInput(raw);
              stopCamera();
              await handleLookup(raw);
              return;
            }
          } catch {
            // Ignore frame decode errors
          }
          if (streamRef.current) {
            setTimeout(scanLoop, 300);
          }
        };
        scanLoop();
      });
    } catch {
      setScannerError('Could not access camera. Check camera permissions or enter the reference manually.');
    }
  };

  const handleCheckIn = async () => {
    if (!selected) return;
    setActionBusy(true);
    setActionMessage(null);
    try {
      const res = await fetch('/api/admin/check-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CHECK_IN',
          referenceNumber: selected.booking.referenceNumber,
          verifiedVia: selected.detectedVia,
          notes: checkInNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMessage({ type: 'error', text: data?.error || 'Failed to check in booking.' });
        return;
      }
      updateItemInList(data.checkIn);
      setActionMessage({
        type: 'success',
        text: `Verified and checked in ${selected.booking.referenceNumber}.`,
      });
    } catch {
      setActionMessage({ type: 'error', text: 'Network error during check-in.' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleCheckOut = async () => {
    if (!selected) return;
    setActionBusy(true);
    setActionMessage(null);
    try {
      const res = await fetch('/api/admin/check-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CHECK_OUT',
          referenceNumber: selected.booking.referenceNumber,
          notes: checkInNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMessage({ type: 'error', text: data?.error || 'Failed to record check-out.' });
        return;
      }
      updateItemInList(data.checkIn);
      setActionMessage({
        type: 'success',
        text: `Recorded check-out for ${selected.booking.referenceNumber}.`,
      });
    } catch {
      setActionMessage({ type: 'error', text: 'Network error during check-out.' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleAddFollowUpTask = () => {
    const title = newTaskTitle.trim();
    if (!title) return;
    const task: FollowUpTask = {
      id: `task-${Date.now().toString(36)}-${Math.floor(100 + Math.random() * 900)}`,
      title,
      assignee: newTaskAssignee.trim() || undefined,
      dueDate: newTaskDueDate.trim() || undefined,
      completed: false,
      completedAt: null,
    };
    setFollowUpTasks((prev) => [...prev, task]);
    setNewTaskTitle('');
    setNewTaskAssignee('');
    setNewTaskDueDate('');
  };

  const handleCompleteAndInspect = async () => {
    if (!selected) return;
    setActionBusy(true);
    setActionMessage(null);
    try {
      const res = await fetch('/api/admin/check-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'COMPLETE_INSPECT',
          referenceNumber: selected.booking.referenceNumber,
          hallInspected,
          inspectionSummary,
          followUpTasks,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMessage({ type: 'error', text: data?.error || 'Failed to save event inspection.' });
        return;
      }
      updateItemInList(data.checkIn);
      setActionMessage({
        type: 'success',
        text: `Event completion and inspection saved for ${selected.booking.referenceNumber}.`,
      });
    } catch {
      setActionMessage({ type: 'error', text: 'Network error while saving inspection.' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleTask = async (taskId: string, nextCompleted: boolean) => {
    setFollowUpTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? { ...t, completed: nextCompleted, completedAt: nextCompleted ? new Date().toISOString() : null }
          : t
      )
    );
    if (!selected || selected.checkIn.status === 'NOT_CHECKED_IN') return;
    const existsInSaved = selected.checkIn.followUpTasks.some((t) => t.id === taskId);
    if (!existsInSaved) return;

    try {
      const res = await fetch('/api/admin/check-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'TOGGLE_TASK',
          referenceNumber: selected.booking.referenceNumber,
          taskId,
          completed: nextCompleted,
        }),
      });
      const data = await res.json();
      if (res.ok && data.checkIn) {
        updateItemInList(data.checkIn);
      }
    } catch {
      // Keep optimistic state
    }
  };

  const filteredItems = items.filter((item) =>
    filterTab === 'ALL' ? true : item.checkIn.status === filterTab
  );

  const statusBadge = (status: CheckInStatus) => {
    if (status === 'COMPLETED') {
      return <Badge variant="success">Completed &amp; Closed</Badge>;
    }
    if (status === 'CHECKED_IN') {
      return <Badge variant="warning">Checked In</Badge>;
    }
    return <Badge variant="default">Not Checked In</Badge>;
  };

  return (
    <div className="space-y-6">
      {/* Lookup & QR Verification Bar */}
      <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
              <QrCode className="w-4 h-4 text-[#1A3B2B]" />
              <span>Verify Booking by Reference or QR Code</span>
            </h2>
            <p className="text-xs text-[#615B52]">
              Enter a booking reference (e.g. REQ-...), paste a QR code payload/tracking link, or scan with your camera.
            </p>
          </div>
          {!scannerOpen ? (
            <Button type="button" variant="outline" size="sm" onClick={startQrScanner} className="gap-1.5 text-xs">
              <Camera className="w-3.5 h-3.5" />
              Scan QR Code
            </Button>
          ) : (
            <Button type="button" variant="outline" size="sm" onClick={stopCamera} className="gap-1.5 text-xs text-[#B42318]">
              <CameraOff className="w-3.5 h-3.5" />
              Stop Camera
            </Button>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleLookup(lookupInput);
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8A8275] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder="Enter reference (REQ-...) or QR payload"
              className="w-full h-10 pl-9 pr-3 rounded-md border border-[#D8CBB8] bg-[#FBF9F5] text-sm text-[#1C1917]"
            />
          </div>
          <Button type="submit" disabled={isLookingUp} className="h-10 bg-[#1A3B2B] hover:bg-[#132B20] text-white">
            {isLookingUp ? 'Verifying...' : 'Verify Booking'}
          </Button>
        </form>

        {scannerOpen && (
          <div className="rounded-md overflow-hidden border border-[#E5DFD5] bg-black max-w-sm">
            <video ref={videoRef} className="w-full h-56 object-cover" muted playsInline />
          </div>
        )}
        {scannerError && (
          <Alert variant="warning" title="Camera Scanner">
            {scannerError}
          </Alert>
        )}
        {lookupError && (
          <Alert variant="error" title="Verification Failed">
            {lookupError}
          </Alert>
        )}
      </div>

      {/* Selected Booking Check-In & Post-Event Inspection Workspace */}
      {selected && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Verification & Check-In */}
          <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[#E5DFD5] pb-3">
              <div>
                <span className="text-[11px] font-mono font-semibold text-[#615B52]">
                  {selected.booking.referenceNumber}
                </span>
                <h3 className="text-lg font-bold text-[#1C1917]">{selected.booking.eventName}</h3>
              </div>
              <div className="flex flex-col items-end gap-1">
                {statusBadge(selected.checkIn.status)}
                <Badge
                  variant={
                    selected.booking.status === 'APPROVED'
                      ? 'success'
                      : selected.booking.status === 'PENDING'
                      ? 'warning'
                      : 'danger'
                  }
                  className="text-[10px]"
                >
                  Booking: {selected.booking.status}
                </Badge>
              </div>
            </div>

            {selected.booking.status === 'APPROVED' ? (
              <Alert variant="success" title="Verified: Approved Reservation">
                Reference <strong>{selected.booking.referenceNumber}</strong> is confirmed in Supabase and valid for venue entry.
              </Alert>
            ) : selected.booking.status === 'PENDING' ? (
              <Alert variant="warning" title="Pending Review — Not Confirmed">
                Reference <strong>{selected.booking.referenceNumber}</strong> is still <strong>PENDING</strong> administrator review and cannot be checked in yet.
              </Alert>
            ) : (
              <Alert variant="error" title={`Invalid for Entry — ${selected.booking.status}`}>
                Reference <strong>{selected.booking.referenceNumber}</strong> has status <strong>{selected.booking.status}</strong> and is not valid for entry.
              </Alert>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#FBF9F5] p-3.5 rounded-md border border-[#E5DFD5]">
              <div className="flex items-start gap-2">
                <Building className="w-4 h-4 text-[#1A3B2B] shrink-0 mt-0.5" />
                <div>
                  <span className="block text-[10px] uppercase font-semibold text-[#615B52]">Venue</span>
                  <span className="font-semibold text-[#1C1917]">{selected.booking.hallName}</span>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-[#1A3B2B] shrink-0 mt-0.5" />
                <div>
                  <span className="block text-[10px] uppercase font-semibold text-[#615B52]">Schedule ({tzLabel})</span>
                  <span className="font-semibold text-[#1C1917]">
                    {formatDateInAppTz(selected.booking.startTime)} &bull;{' '}
                    {formatTimeInAppTz(selected.booking.startTime)} – {formatTimeInAppTz(selected.booking.endTime)}
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-2 sm:col-span-2">
                <User className="w-4 h-4 text-[#1A3B2B] shrink-0 mt-0.5" />
                <div>
                  <span className="block text-[10px] uppercase font-semibold text-[#615B52]">Organizer</span>
                  <span className="font-semibold text-[#1C1917]">
                    {selected.booking.requesterName} ({selected.booking.requesterEmail} &bull; {selected.booking.requesterPhone})
                  </span>
                </div>
              </div>
            </div>

            {selected.checkIn.checkedInAt && (
              <div className="p-3 rounded-md bg-[#EBF3EE] border border-[#CDE3D5] text-xs text-[#1A3B2B] space-y-1.5">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Checked in on {new Date(selected.checkIn.checkedInAt).toLocaleString()} by{' '}
                    <strong>{selected.checkIn.checkedInBy}</strong>
                    {selected.checkIn.verifiedVia ? ` (${selected.checkIn.verifiedVia})` : ''}.
                  </span>
                </div>
                {selected.checkIn.checkedOutAt && (
                  <div className="flex items-start gap-2 pt-1 border-t border-[#CDE3D5]">
                    <Clock className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Checked out on {new Date(selected.checkIn.checkedOutAt).toLocaleString()} by{' '}
                      <strong>{selected.checkIn.checkedOutBy}</strong>.
                    </span>
                  </div>
                )}
              </div>
            )}

            {selected.booking.status === 'APPROVED' &&
              selected.checkIn.status === 'NOT_CHECKED_IN' &&
              (() => {
                const win = selected.windowStatus || getClientWindowInfo(selected.booking);
                return !win.canCheckIn && win.reason ? (
                  <Alert variant="warning" title="Outside Check-In Time Window">
                    {win.reason}
                  </Alert>
                ) : null;
              })()}

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#47433E]">
                Check-In / Check-Out Notes (ID verified, key handoff, etc.)
              </label>
              <textarea
                rows={2}
                value={checkInNotes}
                onChange={(e) => setCheckInNotes(e.target.value)}
                placeholder="Optional arrival, key-handoff, or departure notes..."
                className="w-full p-2.5 rounded-md border border-[#D8CBB8] bg-[#FBF9F5] text-xs text-[#1C1917]"
              />
            </div>

            {actionMessage && (
              <Alert variant={actionMessage.type === 'success' ? 'success' : 'error'}>
                {actionMessage.text}
              </Alert>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Button
                type="button"
                disabled={
                  actionBusy ||
                  selected.booking.status !== 'APPROVED' ||
                  selected.checkIn.status !== 'NOT_CHECKED_IN' ||
                  !(selected.windowStatus || getClientWindowInfo(selected.booking)).canCheckIn
                }
                onClick={handleCheckIn}
                className="w-full h-11 bg-[#1A3B2B] hover:bg-[#132B20] text-white gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                {selected.checkIn.status === 'NOT_CHECKED_IN'
                  ? 'Verify & Check In'
                  : 'Checked In'}
              </Button>

              <Button
                type="button"
                variant="outline"
                disabled={
                  actionBusy ||
                  !selected.checkIn.checkedInAt ||
                  Boolean(selected.checkIn.checkedOutAt)
                }
                onClick={handleCheckOut}
                className="w-full h-11 border-[#18283E] text-[#18283E] hover:bg-[#F3F5F8] gap-1.5"
              >
                <Clock className="w-4 h-4" />
                {selected.checkIn.checkedOutAt ? 'Checked Out' : 'Record Check-Out'}
              </Button>
            </div>
          </div>

          {/* Right: Post-Event Hall Inspection & Follow-Up Tasks */}
          <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
            <div className="border-b border-[#E5DFD5] pb-3 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-[#C85A32]" />
                  <span>Post-Event Inspection &amp; Follow-Up Tasks</span>
                </h3>
                <p className="text-xs text-[#615B52]">
                  Mark the hall inspected after the event and track any cleaning, repair, or deposit follow-ups.
                </p>
              </div>
              {selected.checkIn.hallInspected && (
                <Badge variant="success" className="text-[10px]">
                  Inspected
                </Badge>
              )}
            </div>

            <label className="flex items-center gap-2.5 p-3 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] cursor-pointer text-xs font-semibold text-[#1C1917]">
              <input
                type="checkbox"
                checked={hallInspected}
                onChange={(e) => setHallInspected(e.target.checked)}
                className="w-4 h-4 accent-[#1A3B2B]"
              />
              <span>Mark hall as inspected after event</span>
            </label>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#47433E]">
                Inspection Summary &amp; Condition Notes
              </label>
              <textarea
                rows={3}
                value={inspectionSummary}
                onChange={(e) => setInspectionSummary(e.target.value)}
                placeholder="Note hall condition, equipment return status, or any issues found..."
                className="w-full p-2.5 rounded-md border border-[#D8CBB8] bg-[#FBF9F5] text-xs text-[#1C1917]"
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#1C1917] flex items-center gap-1.5">
                  <ListChecks className="w-4 h-4 text-[#1A3B2B]" />
                  Follow-Up Tasks ({followUpTasks.length})
                </span>
              </div>

              {followUpTasks.length > 0 && (
                <div className="space-y-1.5">
                  {followUpTasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded border border-[#E5DFD5] bg-[#FBF9F5] text-xs"
                    >
                      <label className="flex items-center gap-2 cursor-pointer flex-1">
                        <input
                          type="checkbox"
                          checked={task.completed}
                          onChange={(e) => handleToggleTask(task.id, e.target.checked)}
                          className="w-3.5 h-3.5 accent-[#1A3B2B]"
                        />
                        <span className={task.completed ? 'line-through text-[#8A8275]' : 'text-[#1C1917] font-medium'}>
                          {task.title}
                        </span>
                        {(task.assignee || task.dueDate) && (
                          <span className="text-[11px] text-[#615B52]">
                            ({[task.assignee, task.dueDate].filter(Boolean).join(' • ')})
                          </span>
                        )}
                      </label>
                      <button
                        type="button"
                        aria-label="Remove task"
                        onClick={() =>
                          setFollowUpTasks((prev) => prev.filter((t) => t.id !== task.id))
                        }
                        className="p-1 text-[#8A8275] hover:text-[#B42318]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Add follow-up task (e.g. Deep clean stage)"
                  className="sm:col-span-6 h-8 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs"
                />
                <input
                  type="text"
                  value={newTaskAssignee}
                  onChange={(e) => setNewTaskAssignee(e.target.value)}
                  placeholder="Assignee"
                  className="sm:col-span-3 h-8 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs"
                />
                <div className="sm:col-span-3 flex gap-1">
                  <input
                    type="date"
                    value={newTaskDueDate}
                    onChange={(e) => setNewTaskDueDate(e.target.value)}
                    className="w-full h-8 px-2 rounded border border-[#D8CBB8] bg-white text-xs"
                  />
                  <Button type="button" variant="outline" size="sm" onClick={handleAddFollowUpTask} className="h-8 px-2.5 shrink-0">
                    <Plus className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            </div>

            <Button
              type="button"
              disabled={actionBusy || selected.booking.status !== 'APPROVED'}
              onClick={handleCompleteAndInspect}
              className="w-full bg-[#C85A32] hover:bg-[#A63F1B] text-white gap-1.5"
            >
              <ClipboardCheck className="w-4 h-4" />
              Complete Event &amp; Save Inspection
            </Button>
          </div>
        </div>
      )}

      {/* Approved Bookings Check-In Queue */}
      <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#1C1917]">
              Approved Bookings ({filteredItems.length})
            </h3>
            <p className="text-xs text-[#615B52]">
              Select any approved booking to check in attendees or record post-event inspection.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'NOT_CHECKED_IN', 'CHECKED_IN', 'COMPLETED'] as FilterTab[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterTab(tab)}
                className={`px-2.5 py-1 rounded text-xs font-semibold border transition-colors ${
                  filterTab === tab
                    ? 'bg-[#1A3B2B] text-white border-[#1A3B2B]'
                    : 'bg-[#FBF9F5] text-[#47433E] border-[#E5DFD5] hover:bg-[#EFECE6]'
                }`}
              >
                {tab === 'ALL'
                  ? 'All'
                  : tab === 'NOT_CHECKED_IN'
                  ? 'Not Checked In'
                  : tab === 'CHECKED_IN'
                  ? 'Checked In'
                  : 'Completed'}
              </button>
            ))}
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <p className="text-xs text-[#615B52] py-6 text-center">
            No approved bookings match this filter.
          </p>
        ) : (
          <div className="divide-y divide-[#E5DFD5]">
            {filteredItems.map(({ booking, checkIn }) => {
              const isSelected = selected?.booking.id === booking.id;
              return (
                <div
                  key={booking.id}
                  className={`py-3 px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isSelected ? 'bg-[#FBF9F5] rounded-md' : ''
                  }`}
                >
                  <div className="space-y-0.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[#1A3B2B]">
                        {booking.referenceNumber}
                      </span>
                      <span className="font-bold text-[#1C1917]">{booking.eventName}</span>
                      {statusBadge(checkIn.status)}
                      {checkIn.hallInspected && (
                        <Badge variant="success" className="text-[10px]">
                          Inspected
                        </Badge>
                      )}
                    </div>
                    <p className="text-[#615B52]">
                      {booking.hallName} &bull; {formatDateInAppTz(booking.startTime)} ({formatTimeInAppTz(booking.startTime)} – {formatTimeInAppTz(booking.endTime)}) &bull; {booking.requesterName}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={isSelected ? 'secondary' : 'outline'}
                    onClick={() => {
                      setSelected({ booking, checkIn, detectedVia: 'LIST' });
                      syncFormFromRecord(checkIn);
                    }}
                    className="text-xs shrink-0"
                  >
                    {isSelected ? 'Selected' : 'Open Check-In'}
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
