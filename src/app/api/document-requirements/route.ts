import { NextRequest, NextResponse } from 'next/server';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import { listEventDocumentRequirements } from '@/lib/services/document-verification-service';

export async function GET(request: NextRequest) {
  try {
    const eventType = new URL(request.url).searchParams.get('eventType')?.trim() || undefined;
    const requirements = await listEventDocumentRequirements(eventType);
    return NextResponse.json(
      { requirements },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Failed to load document requirements.' },
      { status: 500 }
    );
  }
}
