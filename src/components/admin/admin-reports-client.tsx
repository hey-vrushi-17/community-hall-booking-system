'use client';

import * as React from 'react';
import { Download, BarChart3, IndianRupee, CalendarCheck2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface ReportsSummary {
  totalBookings: number;
  approvedCount: number;
  pendingCount: number;
  rejectedCount: number;
  cancelledCount: number;
  cancellationRatePct: number;
  expectedRevenueApproved: number;
  collectedRevenue: number;
  refundedTotal: number;
  outstandingBalance: number;
}

export interface HallUsageRow {
  hallId: string;
  hallName: string;
  district: string;
  hourlyRate: number;
  totalBookings: number;
  approvedBookings: number;
  cancelledBookings: number;
  declinedBookings: number;
  approvedHours: number;
  expectedRevenue: number;
  collectedRevenue: number;
  refundedAmount: number;
}

interface AdminReportsClientProps {
  summary: ReportsSummary;
  hallUsage: HallUsageRow[];
}

export function AdminReportsClient({ summary, hallUsage }: AdminReportsClientProps) {
  const [search, setSearch] = React.useState('');

  const filteredRows = React.useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return hallUsage;
    return hallUsage.filter(
      (h) =>
        h.hallName.toLowerCase().includes(q) ||
        h.district.toLowerCase().includes(q)
    );
  }, [hallUsage, search]);

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-1">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-[#5E574D]">
            <span>Total Bookings</span>
            <CalendarCheck2 className="w-4 h-4 text-[#1A3B2B]" />
          </div>
          <div className="text-2xl font-extrabold text-[#1C1917]">{summary.totalBookings}</div>
          <div className="text-xs text-[#4D4841]">
            {summary.approvedCount} Approved • {summary.pendingCount} Pending
          </div>
        </div>

        <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-1">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-[#5E574D]">
            <span>Expected Revenue</span>
            <IndianRupee className="w-4 h-4 text-[#1A3B2B]" />
          </div>
          <div className="text-2xl font-extrabold text-[#1A3B2B]">
            ₹{summary.expectedRevenueApproved.toLocaleString('en-IN')}
          </div>
          <div className="text-xs text-[#4D4841]">
            Collected: ₹{summary.collectedRevenue.toLocaleString('en-IN')} • Due: ₹
            {summary.outstandingBalance.toLocaleString('en-IN')}
          </div>
        </div>

        <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-1">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-[#5E574D]">
            <span>Cancellations</span>
            <XCircle className="w-4 h-4 text-[#B42318]" />
          </div>
          <div className="text-2xl font-extrabold text-[#B42318]">{summary.cancelledCount}</div>
          <div className="text-xs text-[#4D4841]">
            {summary.cancellationRatePct}% cancellation rate • {summary.rejectedCount} Declined
          </div>
        </div>

        <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-1">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-[#5E574D]">
            <span>Refunds Issued</span>
            <BarChart3 className="w-4 h-4 text-[#C85A32]" />
          </div>
          <div className="text-2xl font-extrabold text-[#1C1917]">
            ₹{summary.refundedTotal.toLocaleString('en-IN')}
          </div>
          <div className="text-xs text-[#4D4841]">Confirmed online refunds</div>
        </div>
      </div>

      {/* Export & Search Bar */}
      <div className="civic-card p-4 bg-white border border-[#E5DFD5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex-1 max-w-sm">
          <label htmlFor="report-hall-search" className="sr-only">
            Filter hall usage report by hall name or district
          </label>
          <input
            id="report-hall-search"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter halls by name or district..."
            className="w-full px-3 py-2 text-xs rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-[#1C1917]"
          />
        </div>

        <a href="/api/admin/reports?format=csv">
          <Button type="button" variant="primary" size="sm" className="text-xs gap-1.5">
            <Download className="w-3.5 h-3.5" />
            <span>Export Full Report (CSV)</span>
          </Button>
        </a>
      </div>

      {/* Hall Usage & Revenue Table */}
      <div
        className="civic-card bg-white border border-[#E5DFD5] overflow-x-auto"
        tabIndex={0}
        aria-label="Hall usage, bookings, cancellations, and revenue table"
      >
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#FBF9F5] border-b border-[#E5DFD5] text-[#4D4841] uppercase text-[11px]">
              <th scope="col" className="p-3.5">Hall</th>
              <th scope="col" className="p-3.5">District</th>
              <th scope="col" className="p-3.5 text-right">Rate</th>
              <th scope="col" className="p-3.5 text-right">Total</th>
              <th scope="col" className="p-3.5 text-right">Approved</th>
              <th scope="col" className="p-3.5 text-right">Cancelled</th>
              <th scope="col" className="p-3.5 text-right">Hours</th>
              <th scope="col" className="p-3.5 text-right">Expected Rev.</th>
              <th scope="col" className="p-3.5 text-right">Collected</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5DFD5]">
            {filteredRows.map((h) => (
              <tr key={h.hallId} className="hover:bg-[#FBF9F5]">
                <th scope="row" className="p-3.5 font-semibold text-[#1C1917]">
                  {h.hallName}
                </th>
                <td className="p-3.5 text-[#4D4841]">{h.district}</td>
                <td className="p-3.5 text-right">₹{h.hourlyRate.toLocaleString('en-IN')}</td>
                <td className="p-3.5 text-right font-semibold">{h.totalBookings}</td>
                <td className="p-3.5 text-right text-[#1A3B2B] font-semibold">{h.approvedBookings}</td>
                <td className="p-3.5 text-right text-[#B42318]">{h.cancelledBookings}</td>
                <td className="p-3.5 text-right">{h.approvedHours}</td>
                <td className="p-3.5 text-right font-semibold">
                  ₹{h.expectedRevenue.toLocaleString('en-IN')}
                </td>
                <td className="p-3.5 text-right text-[#1A3B2B] font-semibold">
                  ₹{h.collectedRevenue.toLocaleString('en-IN')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
