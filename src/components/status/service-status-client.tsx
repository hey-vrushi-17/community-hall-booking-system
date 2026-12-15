'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
  CalendarCheck,
  CreditCard,
  Mail,
  Clock,
} from 'lucide-react';
import {
  ServiceHealthLevel,
  ServiceStatusItem,
  SystemServiceStatusReport,
} from '@/lib/services/service-status';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { formatDateTimeInAppTz, getTimezoneLabel } from '@/lib/utils/timezone';

const STATUS_BADGE: Record<
  ServiceHealthLevel,
  { label: string; classes: string; Icon: typeof CheckCircle2 }
> = {
  OPERATIONAL: {
    label: 'Operational',
    classes: 'bg-[#EBF3EE] text-[#1A3B2B] border-[#C6DFCE]',
    Icon: CheckCircle2,
  },
  DEGRADED: {
    label: 'Degraded / Limited',
    classes: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
    Icon: AlertTriangle,
  },
  OUTAGE: {
    label: 'Service Disruption',
    classes: 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA]',
    Icon: XCircle,
  },
};

const SERVICE_ICONS: Record<ServiceStatusItem['id'], typeof CalendarCheck> = {
  booking: CalendarCheck,
  availability: Clock,
  payment: CreditCard,
  email: Mail,
};

interface ServiceStatusClientProps {
  initialReport: SystemServiceStatusReport;
}

export function ServiceStatusClient({ initialReport }: ServiceStatusClientProps) {
  const [report, setReport] = React.useState<SystemServiceStatusReport>(initialReport);
  const [refreshing, setRefreshing] = React.useState(false);
  const tzLabel = getTimezoneLabel();

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/status', { cache: 'no-store' });
      const data = await res.json().catch(() => null);
      if (data && Array.isArray(data.services)) {
        setReport(data);
      }
    } finally {
      setRefreshing(false);
    }
  };

  const overallMeta = STATUS_BADGE[report.overallStatus];
  const OverallIcon = overallMeta.Icon;

  return (
    <div className="space-y-6">
      {/* Overall Status Banner */}
      <div
        className={`civic-card p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          report.overallStatus === 'OPERATIONAL'
            ? 'bg-[#EBF3EE] border-[#C6DFCE]'
            : report.overallStatus === 'DEGRADED'
            ? 'bg-[#FFFBEB] border-[#FDE68A]'
            : 'bg-[#FEF3F2] border-[#FECDCA]'
        }`}
      >
        <div className="flex items-start gap-3">
          <OverallIcon className="w-6 h-6 shrink-0 mt-0.5 text-[#1C1917]" />
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-[#1C1917]">
              {report.overallStatus === 'OPERATIONAL'
                ? 'All Core Services Operational'
                : report.overallStatus === 'DEGRADED'
                ? 'Partial Service Degradation — Delays Possible'
                : 'Service Outage Detected'}
            </h2>
            <p className="text-xs text-[#4D4841]">
              Last checked: {formatDateTimeInAppTz(report.checkedAt)} ({tzLabel})
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={refreshing}
          onClick={handleRefresh}
          className="text-xs gap-1.5 bg-white shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>{refreshing ? 'Checking...' : 'Refresh Status'}</span>
        </Button>
      </div>

      {/* Clear Delay / Impact Notice */}
      {report.hasDelayRisk && report.delayNotice && (
        <Alert
          variant={report.overallStatus === 'OUTAGE' ? 'error' : 'warning'}
          title="Potential Delays to Requests or Notifications"
        >
          <p>{report.delayNotice}</p>
          <div className="flex flex-wrap gap-3 mt-2 font-semibold">
            <Link href="/track" className="underline">
              Track Request Status →
            </Link>
            <Link href="/my-requests" className="underline">
              My Booking Requests →
            </Link>
            <Link href="/support" className="underline">
              Contact Support →
            </Link>
          </div>
        </Alert>
      )}

      {/* Individual Service Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {report.services.map((service) => {
          const meta = STATUS_BADGE[service.status];
          const StatusIcon = meta.Icon;
          const ServiceIcon = SERVICE_ICONS[service.id];

          return (
            <div
              key={service.id}
              className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ServiceIcon className="w-4 h-4 text-[#1A3B2B]" />
                  <h3 className="text-sm font-bold text-[#1C1917]">{service.name}</h3>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${meta.classes}`}
                >
                  <StatusIcon className="w-3 h-3" />
                  <span>{meta.label}</span>
                </span>
              </div>

              <p className="text-xs text-[#4D4841] leading-relaxed">{service.summary}</p>

              {service.impactNotice && (
                <div className="p-2.5 rounded bg-[#FBF9F5] border border-[#E5DFD5] text-[11px] text-[#615B52]">
                  <strong className="text-[#1C1917]">Impact Notice:</strong> {service.impactNotice}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
