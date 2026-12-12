import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getBookingByReference } from '@/lib/services/booking-store';
import {
  getDocumentTemplateById,
  getTemplatesForBooking,
} from '@/lib/services/document-template-store';

export async function GET(request: NextRequest) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const downloadId = searchParams.get('downloadId')?.trim();

    if (downloadId) {
      const tpl = await getDocumentTemplateById(downloadId);
      if (!tpl) {
        return NextResponse.json({ error: 'Document template not found.' }, { status: 404 });
      }

      if (tpl.filePath && isSupabaseConfigured()) {
        const adminClient = createAdminClient();
        if (adminClient) {
          const { data, error } = await adminClient.storage
            .from('booking-documents')
            .download(tpl.filePath);
          if (!error && data) {
            const arrayBuffer = await data.arrayBuffer();
            return new NextResponse(arrayBuffer, {
              status: 200,
              headers: {
                'Content-Type': tpl.mimeType || 'application/octet-stream',
                'Content-Disposition': `attachment; filename="${tpl.fileName || `${tpl.id}.pdf`}"`,
                'Cache-Control': 'no-store',
              },
            });
          }
        }
      }

      const safeTitle = tpl.title.replace(/[^a-zA-Z0-9._-]+/g, '-').toLowerCase();
      const bodyText = [
        `${tpl.title}`,
        `Category: ${tpl.category.replace(/_/g, ' ')}`,
        tpl.targetLabel ? `Applies To: ${tpl.targetLabel}` : '',
        tpl.description ? `Summary: ${tpl.description}` : '',
        '',
        '----------------------------------------',
        '',
        tpl.contentText || '(No text content provided)',
      ]
        .filter((line) => line !== '')
        .join('\n');

      return new NextResponse(bodyText, {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Content-Disposition': `attachment; filename="${safeTitle}.txt"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    const ref = searchParams.get('ref')?.trim();
    let bookingId = searchParams.get('bookingId')?.trim() || '';
    let hallId = searchParams.get('hallId')?.trim() || '';

    if (ref) {
      const booking = await getBookingByReference(ref);
      if (!booking) {
        return NextResponse.json({ templates: [] });
      }
      bookingId = booking.id;
      hallId = booking.hallId;
    }

    if (!bookingId && !hallId) {
      return NextResponse.json(
        { error: 'Provide bookingId & hallId or ref.' },
        { status: 400 }
      );
    }

    const templates = await getTemplatesForBooking({ bookingId, hallId });
    return NextResponse.json({ templates }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load document templates.' }, { status: 500 });
  }
}
