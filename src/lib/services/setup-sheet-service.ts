import { Booking, EventSetupSheetData, Hall } from '@/types';
import {
  getAvailableEquipmentForHall,
  getAvailableRoomLayoutsForHall,
} from '@/lib/config/equipment-catalog';
import {
  formatDateInAppTz,
  formatDateTimeInAppTz,
  formatTimeInAppTz,
  getTimezoneLabel,
} from '@/lib/utils/timezone';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildEventSetupSheetData(
  booking: Booking,
  hall: Hall | null
): EventSetupSheetData {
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
      neighborhood: '',
      amenities: [],
      images: [],
      featured: false,
      isActive: true,
      rulesAndPolicies: [],
      operatingHours: { open: '08:00', close: '22:00', days: 'Monday through Sunday' },
    } satisfies Hall);

  const layouts = getAvailableRoomLayoutsForHall(effectiveHall);
  const selectedLayout = layouts.find((l) => l.id === booking.roomLayout);

  const equipmentCatalog = getAvailableEquipmentForHall(effectiveHall);
  const equipmentChecklist = (booking.equipmentRequests || [])
    .filter((item) => item.quantity > 0)
    .map((item) => {
      const catalogItem = equipmentCatalog.find((e) => e.id === item.id);
      return {
        id: item.id,
        label: catalogItem?.label || item.id,
        quantity: item.quantity,
        unitLabel: catalogItem?.unitLabel || 'units',
      };
    });

  const setupMinutes = typeof booking.setupMinutes === 'number' ? booking.setupMinutes : 30;
  const cleanupMinutes = typeof booking.cleanupMinutes === 'number' ? booking.cleanupMinutes : 30;

  const startMs = new Date(booking.startTime).getTime();
  const endMs = new Date(booking.endTime).getTime();
  const setupStartIso = new Date(startMs - setupMinutes * 60 * 1000).toISOString();
  const cleanupEndIso = new Date(endMs + cleanupMinutes * 60 * 1000).toISOString();
  const tzLabel = getTimezoneLabel();

  return {
    bookingId: booking.id,
    referenceNumber: booking.referenceNumber,
    hallId: effectiveHall.id,
    hallName: effectiveHall.name,
    hallAddress: effectiveHall.address,
    eventName: booking.eventName,
    eventType: booking.eventType,
    expectedAttendees: booking.expectedAttendees,
    requesterName: booking.requesterName,
    requesterOrg: booking.requesterOrg || null,
    requesterPhone: booking.requesterPhone,
    requesterEmail: booking.requesterEmail,
    eventDate: formatDateInAppTz(booking.startTime),
    setupStartsAt: `${formatTimeInAppTz(setupStartIso)} (${tzLabel})`,
    eventWindow: `${formatTimeInAppTz(booking.startTime)} – ${formatTimeInAppTz(booking.endTime)} (${tzLabel})`,
    cleanupEndsAt: `${formatTimeInAppTz(cleanupEndIso)} (${tzLabel})`,
    setupMinutes,
    cleanupMinutes,
    roomLayoutLabel: selectedLayout?.label || booking.roomLayout || 'Standard Theater Seating',
    roomLayoutDescription:
      selectedLayout?.description || 'Standard municipal hall seating arrangement.',
    equipmentChecklist,
    specialRequests: booking.specialRequests || null,
    decisionNotes: booking.decisionNotes || null,
    generatedAt: formatDateTimeInAppTz(new Date().toISOString()),
  };
}

export function generatePrintableSetupSheetHtml(sheet: EventSetupSheetData): string {
  const equipmentRows =
    sheet.equipmentChecklist.length > 0
      ? sheet.equipmentChecklist
          .map(
            (eq) => `
          <tr>
            <td style="width: 34px; text-align: center; font-size: 16px;">&#9744;</td>
            <td><strong>${escapeHtml(eq.label)}</strong></td>
            <td style="text-align: right; font-weight: bold;">${eq.quantity}</td>
            <td style="color: #615B52;">${escapeHtml(eq.unitLabel)}</td>
            <td style="width: 140px; color: #8A8275;">Initials: ________</td>
          </tr>
        `
          )
          .join('')
      : `
        <tr>
          <td colspan="5" style="color: #615B52; font-style: italic; text-align: center; padding: 14px;">
            No additional equipment requested beyond standard hall fixtures.
          </td>
        </tr>
      `;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Staff Setup Sheet — ${escapeHtml(sheet.referenceNumber)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #1C1917;
      background: #F5F2EB;
      margin: 0;
      padding: 24px;
      font-size: 13px;
      line-height: 1.5;
    }
    .sheet {
      max-width: 820px;
      margin: 0 auto;
      background: #FFFFFF;
      border: 1px solid #D8CBB8;
      border-radius: 10px;
      padding: 28px 32px;
    }
    .toolbar {
      max-width: 820px;
      margin: 0 auto 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .btn-print {
      background: #1A3B2B;
      color: #FFFFFF;
      border: none;
      padding: 9px 16px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #1A3B2B;
      padding-bottom: 14px;
      margin-bottom: 18px;
    }
    .badge {
      display: inline-block;
      background: #EBF3EE;
      color: #1A3B2B;
      border: 1px solid #C6DFCE;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    h1 {
      margin: 6px 0 2px;
      font-size: 20px;
      color: #1C1917;
    }
    h2 {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #1A3B2B;
      border-bottom: 1px solid #E5DFD5;
      padding-bottom: 5px;
      margin: 18px 0 10px;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
    }
    .grid-3 {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
    }
    .box {
      background: #FBF9F5;
      border: 1px solid #E5DFD5;
      border-radius: 8px;
      padding: 12px 14px;
    }
    .label {
      font-size: 11px;
      text-transform: uppercase;
      color: #615B52;
      font-weight: 600;
      display: block;
      margin-bottom: 2px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 6px;
    }
    th, td {
      border: 1px solid #E5DFD5;
      padding: 8px 10px;
      text-align: left;
      font-size: 12px;
    }
    th {
      background: #FBF9F5;
      font-size: 11px;
      text-transform: uppercase;
      color: #615B52;
    }
    .signoff {
      margin-top: 24px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      padding-top: 14px;
      border-top: 1px dashed #D8CBB8;
    }
    .sig-line {
      margin-top: 30px;
      border-top: 1px solid #1C1917;
      padding-top: 4px;
      font-size: 11px;
      color: #615B52;
    }
    @media print {
      body { background: #FFFFFF; padding: 0; }
      .toolbar { display: none; }
      .sheet { border: none; border-radius: 0; padding: 0; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span style="font-size: 12px; color: #615B52;">
      CivicSpaces Staff Operations • Approved Event Setup Sheet
    </span>
    <button class="btn-print" onclick="window.print()">Print Setup Sheet</button>
  </div>

  <div class="sheet">
    <div class="header">
      <div>
        <span class="badge">Approved Event • Staff Setup Sheet</span>
        <h1>${escapeHtml(sheet.eventName)}</h1>
        <div style="color: #615B52; font-size: 12px;">
          ${escapeHtml(sheet.hallName)} • ${escapeHtml(sheet.hallAddress)}
        </div>
      </div>
      <div style="text-align: right;">
        <div style="font-family: monospace; font-size: 14px; font-weight: 700; color: #1A3B2B;">
          ${escapeHtml(sheet.referenceNumber)}
        </div>
        <div style="font-size: 11px; color: #615B52;">
          ${escapeHtml(sheet.eventType)} • ${sheet.expectedAttendees} guests
        </div>
      </div>
    </div>

    <h2>1. Schedule &amp; Setup / Cleanup Timeline</h2>
    <div class="grid-3">
      <div class="box">
        <span class="label">Setup Crew Access</span>
        <strong style="color: #1A3B2B; font-size: 14px;">${escapeHtml(sheet.setupStartsAt)}</strong>
        <div style="font-size: 11px; color: #615B52;">${sheet.setupMinutes} mins pre-event setup</div>
      </div>
      <div class="box">
        <span class="label">Event Date &amp; Hours</span>
        <strong style="font-size: 14px;">${escapeHtml(sheet.eventDate)}</strong>
        <div style="font-size: 11px; color: #1C1917;">${escapeHtml(sheet.eventWindow)}</div>
      </div>
      <div class="box">
        <span class="label">Cleanup &amp; Clear By</span>
        <strong style="color: #C85A32; font-size: 14px;">${escapeHtml(sheet.cleanupEndsAt)}</strong>
        <div style="font-size: 11px; color: #615B52;">${sheet.cleanupMinutes} mins post-event cleanup</div>
      </div>
    </div>

    <h2>2. Room Layout &amp; Organizer Contact</h2>
    <div class="grid-2">
      <div class="box">
        <span class="label">Requested Room Layout</span>
        <strong style="font-size: 14px;">${escapeHtml(sheet.roomLayoutLabel)}</strong>
        <p style="margin: 4px 0 0; font-size: 12px; color: #615B52;">
          ${escapeHtml(sheet.roomLayoutDescription)}
        </p>
      </div>
      <div class="box">
        <span class="label">Event Organizer</span>
        <strong>${escapeHtml(sheet.requesterName)}</strong>
        ${sheet.requesterOrg ? `<span> (${escapeHtml(sheet.requesterOrg)})</span>` : ''}
        <div style="font-size: 12px; color: #615B52; margin-top: 2px;">
          Phone: ${escapeHtml(sheet.requesterPhone)}<br/>
          Email: ${escapeHtml(sheet.requesterEmail)}
        </div>
      </div>
    </div>

    <h2>3. Equipment Staging Checklist</h2>
    <table>
      <thead>
        <tr>
          <th style="width: 34px; text-align: center;">Done</th>
          <th>Equipment Item</th>
          <th style="text-align: right;">Qty</th>
          <th>Unit</th>
          <th>Staged By</th>
        </tr>
      </thead>
      <tbody>
        ${equipmentRows}
      </tbody>
    </table>

    <h2>4. Special Requests &amp; Staff Notes</h2>
    <div class="box">
      <p style="margin: 0 0 6px;">
        <strong>Organizer Notes:</strong>
        ${sheet.specialRequests ? escapeHtml(sheet.specialRequests) : '<span style="color: #8A8275;">None provided.</span>'}
      </p>
      <p style="margin: 0;">
        <strong>Approval Notes:</strong>
        ${sheet.decisionNotes ? escapeHtml(sheet.decisionNotes) : '<span style="color: #8A8275;">None.</span>'}
      </p>
    </div>

    <div class="signoff">
      <div>
        <div class="sig-line">Pre-Event Setup Verified By (Facility Staff / Caretaker) &amp; Time</div>
      </div>
      <div>
        <div class="sig-line">Post-Event Cleanup &amp; Equipment Return Verified By &amp; Time</div>
      </div>
    </div>

    <div style="margin-top: 16px; font-size: 10px; color: #8A8275; text-align: right;">
      Generated: ${escapeHtml(sheet.generatedAt)}
    </div>
  </div>
</body>
</html>`;
}
