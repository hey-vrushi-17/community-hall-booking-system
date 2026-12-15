import { NextResponse } from 'next/server';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getSystemServiceStatus } from '@/lib/services/service-status';

export async function GET() {
  try {
    const status = await getSystemServiceStatus();
    return NextResponse.json(status, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Service status check error:', err);
    return NextResponse.json(
      {
        overallStatus: 'OUTAGE',
        hasDelayRisk: true,
        delayNotice:
          'Unable to complete service health checks. Booking requests or notifications may be delayed.',
        checkedAt: new Date().toISOString(),
        services: [],
      },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
