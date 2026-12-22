'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Inbox,
  CheckCircle2,
  Wrench,
  Building,
  TrendingUp,
  ArrowRight,
  Clock,
  Calendar,
  History,
  BellRing,
  Package,
  QrCode,
} from 'lucide-react';
import {
  AdminDashboardSummary,
  AuditEvent,
  Booking,
  BookingCheckInRecord,
  Hall,
  HallInventoryItem,
} from '@/types';
import type { AdminAnalyticsReport } from '@/lib/services/admin-analytics-service';
import { AdminAnalyticsSection } from '@/components/admin/admin-analytics-section';
import { Button } from '@/components/ui/button';
import { formatDateInAppTz, formatTimeInAppTz, formatDateTimeInAppTz, getTimezoneLabel } from '@/lib/utils/timezone';

interface AdminDashboardClientProps {
  summary: AdminDashboardSummary;
  halls: Hall[];
  recentAuditEvents: AuditEvent[];
  initialAnalyticsReport?: AdminAnalyticsReport;
  recentCheckIns?: BookingCheckInRecord[];
  todaysSchedule?: Booking[];
  upcomingEventsCount?: number;
  todaysCheckInsCount?: number;
  waitlistSummary?: { waitingCount: number; notifiedCount: number };
  inventoryIssues?: HallInventoryItem[];
}

export function AdminDashboardClient({
  summary,
  halls,
  recentAuditEvents,
  initialAnalyticsReport,
  recentCheckIns = [],
  todaysSchedule = [],
  upcomingEventsCount,
  todaysCheckInsCount = 0,
  waitlistSummary = { waitingCount: 0, notifiedCount: 0 },
  inventoryIssues = [],
}: AdminDashboardClientProps) {
  const tzLabel = getTimezoneLabel();

  return (
    <div className="space-y-8">
      {/* 1. KPI Metric Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="civic-card p-5 bg-white border border-[#E5DFD5] shadow-xs flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#8A8275] uppercase tracking-wider">
              Pending Queue
            </span>
            <div className="w-8 h-8 rounded-full bg-[#FEF6EE] text-[#C85A32] flex items-center justify-center font-bold">
              <Inbox className="w-4 h-4" />
            </div>
          </div>
          <div>
            <span className="text-3xl font-extrabold text-[#C85A32] block">
              {summary.pendingCount}
            </span>
            <span className="text-xs text-[#615B52]">Awaiting facility review</span>
          </div>
          <Link href="/admin/queue">
            <Button variant="outline" size="sm" className="w-full text-xs gap-1.5 mt-1">
              <span>Process Requests</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>

        <div className="civic-card p-5 bg-white border border-[#E5DFD5] shadow-xs flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#8A8275] uppercase tracking-wider">
              Confirmed Events
            </span>
            <div className="w-8 h-8 rounded-full bg-[#EBF3EE] text-[#1A3B2B] flex items-center justify-center font-bold">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div>
            <span className="text-3xl font-extrabold text-[#1A3B2B] block">
              {upcomingEventsCount ?? summary.approvedCount}
            </span>
            <span className="text-xs text-[#615B52]">Upcoming approved events</span>
          </div>
          <Link href="/admin/records">
            <Button variant="outline" size="sm" className="w-full text-xs gap-1.5 mt-1">
              <span>View Booking Records</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>

        <div className="civic-card p-5 bg-white border border-[#E5DFD5] shadow-xs flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#8A8275] uppercase tracking-wider">
              Maintenance Windows
            </span>
            <div className="w-8 h-8 rounded-full bg-[#FAEEE8] text-[#C85A32] flex items-center justify-center font-bold">
              <Wrench className="w-4 h-4" />
            </div>
          </div>
          <div>
            <span className="text-3xl font-extrabold text-[#1C1917] block">
              {summary.activeMaintenanceCount}
            </span>
            <span className="text-xs text-[#615B52]">Active or scheduled</span>
          </div>
          <Link href="/admin/maintenance">
            <Button variant="outline" size="sm" className="w-full text-xs gap-1.5 mt-1">
              <span>Manage Maintenance</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>

        <div className="civic-card p-5 bg-white border border-[#E5DFD5] shadow-xs flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#8A8275] uppercase tracking-wider">
              Public Facilities
            </span>
            <div className="w-8 h-8 rounded-full bg-[#F3EFE8] text-[#18283E] flex items-center justify-center font-bold">
              <Building className="w-4 h-4" />
            </div>
          </div>
          <div>
            <span className="text-3xl font-extrabold text-[#18283E] block">
              {halls.filter((h) => h.isActive).length} / {halls.length}
            </span>
            <span className="text-xs text-[#615B52]">Active / total venues</span>
          </div>
          <Link href="/admin/halls">
            <Button variant="outline" size="sm" className="w-full text-xs gap-1.5 mt-1">
              <span>Manage Halls</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>

        <div className="civic-card p-5 bg-white border border-[#E5DFD5] shadow-xs flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#8A8275] uppercase tracking-wider">
              Today&apos;s Check-Ins
            </span>
            <div className="w-8 h-8 rounded-full bg-[#EBF3EE] text-[#1A3B2B] flex items-center justify-center font-bold">
              <QrCode className="w-4 h-4" />
            </div>
          </div>
          <div>
            <span className="text-3xl font-extrabold text-[#1A3B2B] block">
              {todaysCheckInsCount}
            </span>
            <span className="text-xs text-[#615B52]">Checked in today</span>
          </div>
          <Link href="/admin/check-in">
            <Button variant="outline" size="sm" className="w-full text-xs gap-1.5 mt-1">
              <span>Open Check-In</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Operational Tools Strip: Today's Schedule, Waitlist Summary & Inventory Issues */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="civic-card p-5 bg-white border border-[#E5DFD5] shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-2.5">
            <h3 className="text-sm font-bold text-[#1C1917] flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#1A3B2B]" />
              Today&apos;s Schedule ({todaysSchedule.length})
            </h3>
            <Link href="/admin/calendar" className="text-xs text-[#1A3B2B] font-semibold hover:underline">
              Calendar
            </Link>
          </div>
          {todaysSchedule.length === 0 ? (
            <p className="py-4 text-xs text-[#615B52] text-center">No approved events scheduled for today.</p>
          ) : (
            <div className="space-y-2">
              {todaysSchedule.slice(0, 5).map((b) => (
                <div key={b.id} className="p-2.5 rounded bg-[#FBF9F5] border border-[#E5DFD5] text-xs">
                  <span className="font-bold text-[#1C1917] block truncate">{b.eventName}</span>
                  <span className="text-[11px] text-[#615B52]">
                    {b.hallName} &bull; {formatTimeInAppTz(b.startTime)} – {formatTimeInAppTz(b.endTime)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="civic-card p-5 bg-white border border-[#E5DFD5] shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-2.5">
            <h3 className="text-sm font-bold text-[#1C1917] flex items-center gap-1.5">
              <BellRing className="w-4 h-4 text-[#C85A32]" />
              Waitlist Summary
            </h3>
            <Link href="/admin/waitlist" className="text-xs text-[#1A3B2B] font-semibold hover:underline">
              Manage Waitlist
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="p-3 rounded bg-[#FBF9F5] border border-[#E5DFD5]">
              <span className="text-[11px] text-[#615B52] block">Waiting</span>
              <span className="text-2xl font-extrabold text-[#1C1917]">{waitlistSummary.waitingCount}</span>
            </div>
            <div className="p-3 rounded bg-[#FEF6EE] border border-[#F9DBAF]">
              <span className="text-[11px] text-[#B54708] block">Notified (Active)</span>
              <span className="text-2xl font-extrabold text-[#C85A32]">{waitlistSummary.notifiedCount}</span>
            </div>
          </div>
        </div>

        <div className="civic-card p-5 bg-white border border-[#E5DFD5] shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-2.5">
            <h3 className="text-sm font-bold text-[#1C1917] flex items-center gap-1.5">
              <Package className="w-4 h-4 text-[#B42318]" />
              Inventory Issues ({inventoryIssues.length})
            </h3>
            <Link href="/admin/inventory" className="text-xs text-[#1A3B2B] font-semibold hover:underline">
              Open Inventory
            </Link>
          </div>
          {inventoryIssues.length === 0 ? (
            <p className="py-4 text-xs text-[#615B52] text-center">No damaged, missing, or repair-flagged equipment.</p>
          ) : (
            <div className="space-y-2">
              {inventoryIssues.slice(0, 4).map((item) => (
                <div key={item.id} className="p-2.5 rounded bg-[#FEF3F2] border border-[#FECDCA] text-xs">
                  <span className="font-bold text-[#1C1917] block truncate">{item.itemName}</span>
                  <span className="text-[11px] text-[#B42318]">
                    {item.hallName} &bull; {item.damagedQuantity} dmg, {item.missingQuantity} miss ({item.condition})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 2. Real Supabase Booking Analytics, Filters & CSV Export */}
      {initialAnalyticsReport && (
        <AdminAnalyticsSection initialReport={initialAnalyticsReport} halls={halls} />
      )}

      {/* 3. Hall Utilization Breakdown */}
      <div className="civic-card p-6 bg-white border border-[#E5DFD5] shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5DFD5] pb-4">
          <div>
            <h3 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#1A3B2B]" />
              Facility Utilization &amp; Capacity Allocation
            </h3>
            <p className="text-xs text-[#615B52] mt-0.5">
              Utilization rate calculated from confirmed booking hours against standard monthly operating hours.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-[#8A8275] uppercase bg-[#FBF9F5] px-2.5 py-1 rounded border border-[#E5DFD5] self-start sm:self-auto">
            Display Timezone: {tzLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {summary.hallUtilization.map((hall) => {
            const isHigh = hall.utilizationRate >= 30;
            return (
              <div
                key={hall.hallId}
                className="p-4 rounded-lg border border-[#E5DFD5] bg-[#FBF9F5] space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-[#1C1917]">{hall.hallName}</h4>
                    <span className="text-[11px] text-[#615B52]">
                      Max Capacity: {hall.capacity} guests
                    </span>
                  </div>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded ${
                      isHigh
                        ? 'bg-[#EBF3EE] text-[#1A3B2B] border border-[#CDE3D5]'
                        : 'bg-white text-[#615B52] border border-[#E5DFD5]'
                    }`}
                  >
                    {hall.utilizationRate}%
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="w-full bg-[#E5DFD5] h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isHigh ? 'bg-[#1A3B2B]' : 'bg-[#C85A32]'
                      }`}
                      style={{ width: `${Math.max(4, hall.utilizationRate)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-[#8A8275]">
                    <span>{hall.approvedHours} hrs confirmed</span>
                    <span>{hall.totalBookings} events</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Operational Columns: Pending Requests + Upcoming Confirmed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="civic-card p-5 bg-white border border-[#E5DFD5] shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#1C1917] flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#C85A32]" />
                Recent Pending Requests
              </h3>
              <span className="text-[11px] text-[#615B52]">Awaiting administrative review</span>
            </div>
            <Link
              href="/admin/queue"
              className="text-xs text-[#1A3B2B] font-semibold hover:underline flex items-center gap-1"
            >
              <span>View Queue ({summary.pendingCount})</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {summary.recentPendingRequests.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#615B52]">
              All submitted requests have been reviewed and processed.
            </div>
          ) : (
            <div className="space-y-2.5">
              {summary.recentPendingRequests.map((b) => (
                <div
                  key={b.id}
                  className="p-3 rounded-md bg-[#FBF9F5] border border-[#E5DFD5] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#1A3B2B]">
                        {b.referenceNumber}
                      </span>
                      <span className="font-semibold text-[#1C1917] truncate">
                        {b.eventName}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#615B52] truncate">
                      {b.hallName} • {formatDateInAppTz(b.startTime)} ({formatTimeInAppTz(b.startTime)})
                    </div>
                  </div>

                  <Link href="/admin/queue" className="shrink-0">
                    <Button variant="outline" size="sm" className="text-xs py-1 h-7">
                      Review
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="civic-card p-5 bg-white border border-[#E5DFD5] shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#1C1917] flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#1A3B2B]" />
                Upcoming Confirmed Events
              </h3>
              <span className="text-[11px] text-[#615B52]">Approved reservations</span>
            </div>
            <Link
              href="/admin/calendar"
              className="text-xs text-[#1A3B2B] font-semibold hover:underline flex items-center gap-1"
            >
              <span>Open Calendar</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {summary.upcomingApprovedBookings.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#615B52]">
              No confirmed bookings currently on the calendar.
            </div>
          ) : (
            <div className="space-y-2.5">
              {summary.upcomingApprovedBookings.map((b) => (
                <div
                  key={b.id}
                  className="p-3 rounded-md bg-[#EBF3EE] border border-[#CDE3D5] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] font-bold text-[#1A3B2B]">
                        {b.referenceNumber}
                      </span>
                      <span className="font-bold text-[#1C1917] truncate">{b.eventName}</span>
                    </div>
                    <div className="text-[11px] text-[#615B52] truncate">
                      {b.hallName} • {formatDateInAppTz(b.startTime)} ({formatTimeInAppTz(b.startTime)})
                    </div>
                  </div>

                  <span className="text-[10px] font-bold bg-white text-[#1A3B2B] px-2 py-0.5 rounded border border-[#CDE3D5] shrink-0">
                    {b.expectedAttendees} guests
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 4. Active Maintenance & Recent Audit Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="civic-card p-5 bg-white border border-[#E5DFD5] shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#1C1917] flex items-center gap-1.5">
                <Wrench className="w-4 h-4 text-[#C85A32]" />
                Active &amp; Scheduled Maintenance
              </h3>
              <span className="text-[11px] text-[#615B52]">Closures blocking availability</span>
            </div>
            <Link
              href="/admin/maintenance"
              className="text-xs text-[#1A3B2B] font-semibold hover:underline flex items-center gap-1"
            >
              <span>Manage ({summary.activeMaintenanceCount})</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {summary.activeMaintenance.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#615B52]">
              No active or scheduled maintenance windows.
            </div>
          ) : (
            <div className="space-y-2.5">
              {summary.activeMaintenance.map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-md bg-[#FAEEE8] border border-[#F1CEBF] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <span className="font-bold text-[#1C1917] block truncate">{m.title}</span>
                    <span className="text-[11px] text-[#615B52] block truncate">
                      {m.hallName} • {formatDateInAppTz(m.startTime)} ({formatTimeInAppTz(m.startTime)} – {formatTimeInAppTz(m.endTime)})
                    </span>
                  </div>
                  <span className="text-[10px] font-bold bg-white text-[#C85A32] px-2 py-0.5 rounded border border-[#F1CEBF] shrink-0">
                    {m.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="civic-card p-5 bg-white border border-[#E5DFD5] shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#1C1917] flex items-center gap-1.5">
                <History className="w-4 h-4 text-[#18283E]" />
                Recent Audit Activity
              </h3>
              <span className="text-[11px] text-[#615B52]">Latest decisions &amp; system updates</span>
            </div>
            <Link
              href="/admin/audit"
              className="text-xs text-[#1A3B2B] font-semibold hover:underline flex items-center gap-1"
            >
              <span>Full Audit Log</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {recentAuditEvents.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#615B52]">
              No audit events recorded yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentAuditEvents.map((ev) => (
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
                  <p className="font-medium text-[#1C1917] leading-snug">{ev.summary}</p>
                  <span className="text-[11px] text-[#615B52] block">Actor: {ev.actorEmail}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 5. Event Check-In & Check-Out History */}
      <div className="civic-card p-5 bg-white border border-[#E5DFD5] shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-3">
          <div>
            <h3 className="text-sm font-bold text-[#1C1917] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#1A3B2B]" />
              Recent Event Check-In &amp; Check-Out History
            </h3>
            <span className="text-[11px] text-[#615B52]">
              Live arrival and departure timestamps recorded by venue staff
            </span>
          </div>
          <Link
            href="/admin/check-in"
            className="text-xs text-[#1A3B2B] font-semibold hover:underline flex items-center gap-1"
          >
            <span>Open Check-In Console</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {recentCheckIns.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#615B52]">
            No event check-ins or check-outs recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5DFD5] text-[#615B52] text-[11px] uppercase">
                  <th className="py-2 pr-3 font-semibold">Reference</th>
                  <th className="py-2 pr-3 font-semibold">Event &amp; Hall</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 pr-3 font-semibold">Checked In</th>
                  <th className="py-2 font-semibold">Checked Out</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6]">
                {recentCheckIns.map((rec) => (
                  <tr key={rec.bookingId} className="hover:bg-[#FBF9F5]">
                    <td className="py-2.5 pr-3 font-mono font-semibold text-[#18283E] whitespace-nowrap">
                      <Link
                        href={`/admin/check-in?q=${encodeURIComponent(rec.referenceNumber)}`}
                        className="hover:underline"
                      >
                        {rec.referenceNumber}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="font-semibold text-[#1C1917] block">{rec.eventName}</span>
                      <span className="text-[11px] text-[#615B52]">{rec.hallName}</span>
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#EBF3EE] text-[#1A3B2B]">
                        {rec.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-[#47433E] whitespace-nowrap">
                      {rec.checkedInAt ? formatDateTimeInAppTz(rec.checkedInAt) : '—'}
                    </td>
                    <td className="py-2.5 text-[#47433E] whitespace-nowrap">
                      {rec.checkedOutAt ? formatDateTimeInAppTz(rec.checkedOutAt) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
