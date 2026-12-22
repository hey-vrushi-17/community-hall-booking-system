'use client';

import * as React from 'react';
import {
  BarChart3,
  Download,
  Filter,
  Info,
  PieChart,
  Printer,
  RotateCcw,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import type { AdminAnalyticsReport } from '@/lib/services/admin-analytics-service';
import { BookingStatus, Hall } from '@/types';
import { Button } from '@/components/ui/button';

interface AdminAnalyticsSectionProps {
  initialReport: AdminAnalyticsReport;
  halls: Hall[];
}

const STATUS_COLORS: Record<string, { bar: string; badge: string }> = {
  APPROVED: { bar: 'bg-[#1A3B2B]', badge: 'bg-[#EBF3EE] text-[#1A3B2B] border-[#C3D9CB]' },
  PENDING: { bar: 'bg-[#C85A32]', badge: 'bg-[#FEF6EE] text-[#B54708] border-[#F9DBAF]' },
  REJECTED: { bar: 'bg-[#B42318]', badge: 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA]' },
  CANCELLED: { bar: 'bg-[#8A8275]', badge: 'bg-[#F5F2EB] text-[#615B52] border-[#E5DFD5]' },
};

export function AdminAnalyticsSection({
  initialReport,
  halls,
}: AdminAnalyticsSectionProps) {
  const [report, setReport] = React.useState<AdminAnalyticsReport>(initialReport);
  const [startDate, setStartDate] = React.useState(initialReport.filters.startDate);
  const [endDate, setEndDate] = React.useState(initialReport.filters.endDate);
  const [hallId, setHallId] = React.useState(initialReport.filters.hallId);
  const [status, setStatus] = React.useState<BookingStatus | 'ALL'>(
    initialReport.filters.status || 'ALL'
  );
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const applyFilters = async (
    nextStart: string,
    nextEnd: string,
    nextHall: string,
    nextStatus: BookingStatus | 'ALL'
  ) => {
    setIsLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        startDate: nextStart,
        endDate: nextEnd,
        hallId: nextHall,
        status: nextStatus,
      });
      const res = await fetch(`/api/admin/analytics?${qs.toString()}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Unable to load analytics.');
      } else {
        setReport(data);
      }
    } catch {
      setError('Network error while updating analytics.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    const s = initialReport.filters.startDate;
    const e = initialReport.filters.endDate;
    const h = 'ALL';
    const st: BookingStatus | 'ALL' = 'ALL';
    setStartDate(s);
    setEndDate(e);
    setHallId(h);
    setStatus(st);
    void applyFilters(s, e, h, st);
  };

  const exportUrl = `/api/admin/analytics?format=csv&startDate=${encodeURIComponent(
    report.filters.startDate
  )}&endDate=${encodeURIComponent(report.filters.endDate)}&hallId=${encodeURIComponent(
    report.filters.hallId
  )}&status=${encodeURIComponent(report.filters.status || 'ALL')}`;

  const maxMonthlyTotal = Math.max(
    1,
    ...report.monthlyCounts.map((m) => m.total)
  );

  return (
    <div className="space-y-6">
      {/* Filter Toolbar & CSV Export */}
      <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 print:hidden">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
            <div>
              <label
                htmlFor="analytics-start-date"
                className="block text-[11px] font-semibold text-[#4D4841] uppercase tracking-wider mb-1"
              >
                From Date
              </label>
              <input
                id="analytics-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-9 px-2.5 rounded-md border border-[#CDC5B7] bg-[#FAF8F4] text-xs text-[#1C1917]"
              />
            </div>
            <div>
              <label
                htmlFor="analytics-end-date"
                className="block text-[11px] font-semibold text-[#4D4841] uppercase tracking-wider mb-1"
              >
                To Date
              </label>
              <input
                id="analytics-end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full h-9 px-2.5 rounded-md border border-[#CDC5B7] bg-[#FAF8F4] text-xs text-[#1C1917]"
              />
            </div>
            <div>
              <label
                htmlFor="analytics-hall-filter"
                className="block text-[11px] font-semibold text-[#4D4841] uppercase tracking-wider mb-1"
              >
                Hall Filter
              </label>
              <select
                id="analytics-hall-filter"
                value={hallId}
                onChange={(e) => setHallId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-md border border-[#CDC5B7] bg-[#FAF8F4] text-xs text-[#1C1917]"
              >
                <option value="ALL">All Halls ({halls.length})</option>
                {halls.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.neighborhood})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="analytics-status-filter"
                className="block text-[11px] font-semibold text-[#4D4841] uppercase tracking-wider mb-1"
              >
                Booking Status
              </label>
              <select
                id="analytics-status-filter"
                value={status}
                onChange={(e) => setStatus(e.target.value as BookingStatus | 'ALL')}
                className="w-full h-9 px-2.5 rounded-md border border-[#CDC5B7] bg-[#FAF8F4] text-xs text-[#1C1917]"
              >
                <option value="ALL">All Statuses</option>
                <option value="APPROVED">Approved</option>
                <option value="PENDING">Pending Review</option>
                <option value="REJECTED">Declined</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={isLoading}
              onClick={() => void applyFilters(startDate, endDate, hallId, status)}
              className="gap-1.5 text-xs h-9"
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Apply Filters</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleReset}
              className="gap-1.5 text-xs h-9"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </Button>
            <a
              href={exportUrl}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg border border-[#1A3B2B] bg-[#EBF3EE] text-[#1A3B2B] hover:bg-[#DDECE3] text-xs font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </a>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              className="gap-1.5 text-xs h-9"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Summary</span>
            </Button>
          </div>
        </div>

        {error && (
          <p className="text-xs text-[#B42318] font-medium">{error}</p>
        )}

        {/* Filtered Window Summary + Metric Definitions */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-3 border-t border-[#E5DFD5] text-xs">
          <div className="p-2.5 rounded-lg bg-[#FAF8F4] border border-[#E5DFD5]">
            <span className="text-[11px] text-[#615B52] block">Filtered Bookings</span>
            <span className="text-lg font-bold text-[#1C1917]">{report.kpis.totalBookings}</span>
          </div>
          <div className="p-2.5 rounded-lg bg-[#FAF8F4] border border-[#E5DFD5]">
            <span className="text-[11px] text-[#615B52] block">Booked Hours</span>
            <span className="text-lg font-bold text-[#1A3B2B]">{report.kpis.totalBookedHours} hrs</span>
          </div>
          <div className="p-2.5 rounded-lg bg-[#FAF8F4] border border-[#E5DFD5]">
            <span className="text-[11px] text-[#615B52] block">Maintenance Hours</span>
            <span className="text-lg font-bold text-[#C85A32]">{report.kpis.totalMaintenanceHours} hrs</span>
          </div>
          <div className="p-2.5 rounded-lg bg-[#FAF8F4] border border-[#E5DFD5]">
            <span className="text-[11px] text-[#615B52] block">Window Utilization</span>
            <span className="text-lg font-bold text-[#18283E]">{report.kpis.overallUtilizationRate}%</span>
          </div>
          <div className="p-2.5 rounded-lg bg-[#FAF8F4] border border-[#E5DFD5]">
            <span className="text-[11px] text-[#615B52] block">Cancellation Rate</span>
            <span className="text-lg font-bold text-[#B42318]">{report.kpis.cancellationRate}%</span>
          </div>
          <div className="p-2.5 rounded-lg bg-[#FAF8F4] border border-[#E5DFD5]">
            <span className="text-[11px] text-[#615B52] block">Est. Revenue</span>
            <span className="text-lg font-bold text-[#1A3B2B]">
              ₹{report.kpis.estimatedRevenueInr.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        <p className="text-[11px] text-[#615B52] flex items-start gap-1.5 leading-relaxed">
          <Info className="w-3.5 h-3.5 text-[#1A3B2B] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong>Metric Definitions:</strong> Utilization (%) ={' '}
            <code>Approved Booked Hours ÷ Available Operating Hours</code>; Cancellation Rate (%) ={' '}
            <code>Cancelled ÷ Total Filtered Bookings</code>; Est. Revenue ={' '}
            <code>Sum(Approved Booked Hours × Hall Hourly Rate)</code> across {report.filters.startDate} to{' '}
            {report.filters.endDate} ({report.timezone}).
          </span>
        </p>
      </div>

      {/* Peak Booking Days Strip */}
      {report.peakDays && report.peakDays.length > 0 && (
        <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-3">
          <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-2.5">
            <h3 className="text-sm font-bold text-[#1C1917] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#C85A32]" aria-hidden="true" />
              <span>Peak Booking Days</span>
            </h3>
            <span className="text-[11px] text-[#615B52]">Share of filtered bookings by weekday</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs">
            {report.peakDays.map((day) => (
              <div
                key={day.dayOfWeek}
                className="p-2.5 rounded-md bg-[#FAF8F4] border border-[#E5DFD5] space-y-1"
              >
                <span className="font-bold text-[#1C1917] block">{day.dayOfWeek}</span>
                <span className="text-sm font-extrabold text-[#1A3B2B] block">
                  {day.count} <span className="text-[11px] font-normal text-[#615B52]">({day.percentage}%)</span>
                </span>
                <div className="h-1.5 rounded-full bg-[#E5DFD5] overflow-hidden">
                  <div
                    className="h-full bg-[#1A3B2B]"
                    style={{ width: `${Math.min(100, day.percentage)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Charts Row: Monthly Booking Counts + Booking Status Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Booking Counts Chart */}
        <div className="civic-card p-5 sm:p-6 bg-white border border-[#E5DFD5] space-y-4">
          <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-3">
            <div>
              <h3 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#1A3B2B]" aria-hidden="true" />
                <span>Monthly Booking Counts</span>
              </h3>
              <p className="text-xs text-[#615B52]">
                Requests grouped by event month ({report.timezone})
              </p>
            </div>
          </div>

          {report.monthlyCounts.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-xs text-[#615B52]">
                No booking requests fall within {report.filters.startDate} to {report.filters.endDate}.
              </p>
              <Button type="button" variant="outline" size="sm" onClick={handleReset} className="text-xs">
                Reset Filters
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {report.monthlyCounts.map((m) => {
                const widthPct = Math.max(6, Math.round((m.total / maxMonthlyTotal) * 100));
                return (
                  <div key={m.month} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#1C1917]">{m.label}</span>
                      <span className="text-[#615B52]">
                        <strong className="text-[#1C1917]">{m.total}</strong> total ·{' '}
                        <span className="text-[#1A3B2B] font-medium">{m.approved} approved</span> ·{' '}
                        <span className="text-[#C85A32] font-medium">{m.pending} pending</span>
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-[#F3EFE8] overflow-hidden flex">
                      <div
                        className="h-full bg-[#1A3B2B]"
                        style={{ width: `${Math.round((m.approved / maxMonthlyTotal) * 100)}%` }}
                        title={`Approved: ${m.approved}`}
                      />
                      <div
                        className="h-full bg-[#C85A32]"
                        style={{ width: `${Math.round((m.pending / maxMonthlyTotal) * 100)}%` }}
                        title={`Pending: ${m.pending}`}
                      />
                      <div
                        className="h-full bg-[#8A8275]"
                        style={{
                          width: `${Math.max(
                            0,
                            widthPct -
                              Math.round((m.approved / maxMonthlyTotal) * 100) -
                              Math.round((m.pending / maxMonthlyTotal) * 100)
                          )}%`,
                        }}
                        title={`Declined/Cancelled: ${m.rejected + m.cancelled}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Booking Status Distribution */}
        <div className="civic-card p-5 sm:p-6 bg-white border border-[#E5DFD5] space-y-4">
          <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-3">
            <div>
              <h3 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
                <PieChart className="w-4 h-4 text-[#18283E]" aria-hidden="true" />
                <span>Booking Status Distribution</span>
              </h3>
              <p className="text-xs text-[#615B52]">
                Breakdown across {report.kpis.totalBookings} request(s) in range
              </p>
            </div>
          </div>

          {report.kpis.totalBookings === 0 ? (
            <div className="py-10 text-center text-xs text-[#615B52]">
              No booking status data for the selected filter window.
            </div>
          ) : (
            <div className="space-y-4">
              <div
                className="w-full h-4 rounded-full bg-[#F3EFE8] overflow-hidden flex"
                role="img"
                aria-label="Booking status distribution bar"
              >
                {report.statusDistribution.map((item) =>
                  item.percentage > 0 ? (
                    <div
                      key={item.status}
                      className={STATUS_COLORS[item.status]?.bar || 'bg-[#1A3B2B]'}
                      style={{ width: `${item.percentage}%` }}
                      title={`${item.label}: ${item.count} (${item.percentage}%)`}
                    />
                  ) : null
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {report.statusDistribution.map((item) => (
                  <div
                    key={item.status}
                    className="p-3 rounded-lg border border-[#E5DFD5] bg-[#FAF8F4] flex items-center justify-between"
                  >
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                        STATUS_COLORS[item.status]?.badge || ''
                      }`}
                    >
                      {item.label}
                    </span>
                    <span className="text-xs font-bold text-[#1C1917]">
                      {item.count}{' '}
                      <span className="font-normal text-[#615B52]">({item.percentage}%)</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Most Frequently Booked Halls + Detailed Utilization */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="civic-card p-5 sm:p-6 bg-white border border-[#E5DFD5] space-y-4">
          <div className="border-b border-[#E5DFD5] pb-3">
            <h3 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#1A3B2B]" aria-hidden="true" />
              <span>Most Frequently Booked Halls</span>
            </h3>
            <p className="text-xs text-[#615B52]">
              Ranked by approved and total booking volume in the selected window
            </p>
          </div>

          {report.mostBookedHalls.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#615B52]">
              No hall bookings recorded for the selected date range and hall filter.
            </div>
          ) : (
            <div className="space-y-3">
              {report.mostBookedHalls.map((item, idx) => (
                <div
                  key={item.hallId}
                  className="p-3 rounded-lg border border-[#E5DFD5] bg-[#FAF8F4] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[#1C1917] truncate">
                      {idx + 1}. {item.hallName}
                    </div>
                    <div className="text-[11px] text-[#615B52]">
                      {item.neighborhood} · Cap {item.capacity} · {item.bookedHours} booked hrs
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-bold text-[#1A3B2B]">
                      {item.approvedBookings} approved
                    </div>
                    <div className="text-[11px] text-[#615B52]">
                      {item.totalBookings} total
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="civic-card p-5 sm:p-6 bg-white border border-[#E5DFD5] space-y-4">
          <div className="border-b border-[#E5DFD5] pb-3">
            <h3 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
              <Wrench className="w-4 h-4 text-[#C85A32]" aria-hidden="true" />
              <span>Hall Utilization &amp; Maintenance Hours</span>
            </h3>
            <p className="text-xs text-[#615B52]">
              Booked hours vs. available operating hours (after maintenance)
            </p>
          </div>

          <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
            {report.hallUtilization.slice(0, 12).map((hall) => (
              <div key={hall.hallId} className="space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#1C1917] truncate">{hall.hallName}</span>
                  <span className="font-bold text-[#1A3B2B] shrink-0">
                    {hall.utilizationRate}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#F3EFE8] overflow-hidden">
                  <div
                    className="h-full bg-[#1A3B2B] rounded-full"
                    style={{ width: `${Math.min(100, hall.utilizationRate)}%` }}
                  />
                </div>
                <div className="flex flex-wrap justify-between text-[11px] text-[#615B52]">
                  <span>
                    {hall.bookedHours}h booked / {hall.availableOperatingHours}h available
                  </span>
                  <span>{hall.maintenanceHours}h maintenance</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
