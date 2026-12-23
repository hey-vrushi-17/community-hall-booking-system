import { NextRequest, NextResponse } from 'next/server';
import { canAccessHall, getAdminSession } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getAllBookings, getAllMaintenance } from '@/lib/services/booking-store';
import { getAllHallsAdmin } from '@/lib/services/hall-service';
import { redactBookingCustomerContact } from '@/lib/services/staff-service';
import { generateMultiEventIcsContent } from '@/lib/utils/calendar-export';
import {
  formatDateInAppTz,
  formatTimeInAppTz,
  getDatePartInAppTz,
  getTimezoneLabel,
} from '@/lib/utils/timezone';

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

function overlapsDateRange(
  startIso: string,
  endIso: string,
  startDate: string | null,
  endDate: string | null
): boolean {
  const itemStart = getDatePartInAppTz(startIso);
  const itemEnd = getDatePartInAppTz(endIso);
  if (startDate && itemEnd < startDate) return false;
  if (endDate && itemStart > endDate) return false;
  return true;
}

export async function GET(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const format = (searchParams.get('format') || 'csv').toLowerCase();
    const hallId = searchParams.get('hallId')?.trim() || 'ALL';
    const statusFilter = (searchParams.get('status') || 'ALL').toUpperCase();
    const startDate = searchParams.get('startDate')?.trim() || null;
    const endDate = searchParams.get('endDate')?.trim() || null;

    if (hallId !== 'ALL' && !canAccessHall(session.user, hallId)) {
      return NextResponse.json(
        { error: 'You are not assigned to export this facility schedule.' },
        { status: 403 }
      );
    }

    const [allBookings, allMaintenance, allHalls] = await Promise.all([
      getAllBookings(),
      getAllMaintenance(),
      getAllHallsAdmin(true),
    ]);

    const isStaff = session.user.role === 'STAFF';
    const hallAddresses: Record<string, string | undefined> = {};
    for (const h of allHalls) {
      hallAddresses[h.id] = h.address;
    }

    const authorizedBookings = (isStaff
      ? allBookings
          .filter((b) => canAccessHall(session.user, b.hallId))
          .map(redactBookingCustomerContact)
      : allBookings
    ).filter((b) => {
      if (hallId !== 'ALL' && b.hallId !== hallId) return false;
      if (statusFilter === 'APPROVED' && b.status !== 'APPROVED') return false;
      if (statusFilter === 'PENDING' && b.status !== 'PENDING') return false;
      if (statusFilter === 'MAINTENANCE' || statusFilter === 'INSPECTIONS') return false;
      if (statusFilter === 'ALL' && b.status !== 'APPROVED' && b.status !== 'PENDING') {
        return false;
      }
      return overlapsDateRange(b.startTime, b.endTime, startDate, endDate);
    });

    const authorizedMaintenance = (isStaff
      ? allMaintenance.filter((m) => canAccessHall(session.user, m.hallId))
      : allMaintenance
    ).filter((m) => {
      if (hallId !== 'ALL' && m.hallId !== hallId) return false;
      if (statusFilter !== 'ALL' && statusFilter !== 'MAINTENANCE') return false;
      if (m.status !== 'SCHEDULED' && m.status !== 'IN_PROGRESS') return false;
      return overlapsDateRange(m.startTime, m.endTime, startDate, endDate);
    });

    if (format === 'ics') {
      const approvedOnly = authorizedBookings.filter((b) => b.status === 'APPROVED');
      const ics = generateMultiEventIcsContent(approvedOnly, hallAddresses);
      return new NextResponse(ics, {
        status: 200,
        headers: {
          'Content-Type': 'text/calendar; charset=utf-8',
          'Content-Disposition': 'attachment; filename="civicspaces-hall-schedule.ics"',
          'Cache-Control': 'no-store',
        },
      });
    }

    const tzLabel = getTimezoneLabel();
    const header = [
      'Type',
      'Reference',
      'Status',
      'Hall',
      'Title',
      `Date (${tzLabel})`,
      `Start Time (${tzLabel})`,
      `End Time (${tzLabel})`,
      'Organizer / Scope',
      'Attendance',
    ].join(',');

    const bookingRows = authorizedBookings.map((b) =>
      [
        'BOOKING',
        b.referenceNumber,
        b.status,
        b.hallName,
        b.eventName,
        formatDateInAppTz(b.startTime),
        formatTimeInAppTz(b.startTime),
        formatTimeInAppTz(b.endTime),
        b.requesterName,
        b.expectedAttendees,
      ]
        .map(escapeCsvCell)
        .join(',')
    );

    const maintenanceRows = authorizedMaintenance.map((m) =>
      [
        'MAINTENANCE',
        m.id,
        m.status,
        m.hallName,
        m.title,
        formatDateInAppTz(m.startTime),
        formatTimeInAppTz(m.startTime),
        formatTimeInAppTz(m.endTime),
        m.reason,
        '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );

    const csv = [header, ...bookingRows, ...maintenanceRows].join('\r\n');
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="civicspaces-hall-schedule.csv"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Admin schedule export error:', err);
    return NextResponse.json(
      { error: 'Failed to export hall schedule.' },
      { status: 500 }
    );
  }
}
