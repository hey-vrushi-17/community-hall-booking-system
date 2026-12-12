import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { DocumentTemplateCategory, DocumentTemplateTarget } from '@/types';
import {
  createDocumentTemplate,
  deleteDocumentTemplate,
  listDocumentTemplates,
} from '@/lib/services/document-template-store';
import { getHallById } from '@/lib/services/hall-service';
import { bookingStore } from '@/lib/services/booking-store';

const VALID_CATEGORIES: DocumentTemplateCategory[] = [
  'EVENT_RULES',
  'SETUP_INSTRUCTIONS',
  'REQUIRED_FORM',
  'OTHER',
];

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'text/plain',
]);

export async function GET(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const searchParams = new URL(request.url).searchParams;
    const targetType = searchParams.get('targetType') as DocumentTemplateTarget | null;
    const targetId = searchParams.get('targetId') || undefined;

    const templates = await listDocumentTemplates({
      targetType: targetType || undefined,
      targetId,
    });

    return NextResponse.json({ templates }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load templates.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const contentType = request.headers.get('content-type') || '';
    let title = '';
    let category: DocumentTemplateCategory = 'EVENT_RULES';
    let description = '';
    let targetType: DocumentTemplateTarget = 'HALL';
    let targetId = '';
    let contentText = '';
    let file: File | null = null;

    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      title = String(form.get('title') || '').trim();
      category = (String(form.get('category') || 'EVENT_RULES') as DocumentTemplateCategory);
      description = String(form.get('description') || '').trim();
      targetType = (String(form.get('targetType') || 'HALL') as DocumentTemplateTarget);
      targetId = String(form.get('targetId') || '').trim();
      contentText = String(form.get('contentText') || '').trim();
      const maybeFile = form.get('file');
      if (maybeFile instanceof File && maybeFile.size > 0) {
        file = maybeFile;
      }
    } else {
      const body = await request.json().catch(() => ({}));
      title = String(body.title || '').trim();
      category = (body.category || 'EVENT_RULES') as DocumentTemplateCategory;
      description = String(body.description || '').trim();
      targetType = (body.targetType || 'HALL') as DocumentTemplateTarget;
      targetId = String(body.targetId || '').trim();
      contentText = String(body.contentText || '').trim();
    }

    if (!title || !targetId) {
      return NextResponse.json(
        { error: 'Title and target hall/booking are required.' },
        { status: 422 }
      );
    }

    if (!VALID_CATEGORIES.includes(category)) {
      return NextResponse.json({ error: 'Invalid document category.' }, { status: 422 });
    }

    if (targetType !== 'HALL' && targetType !== 'BOOKING') {
      return NextResponse.json({ error: 'Invalid target type.' }, { status: 422 });
    }

    if (!contentText && !file) {
      return NextResponse.json(
        { error: 'Provide either document text/instructions or attach a file.' },
        { status: 422 }
      );
    }

    let targetLabel = targetId;
    if (targetType === 'HALL') {
      const hall = await getHallById(targetId);
      if (hall) targetLabel = hall.name;
    } else {
      const booking = await bookingStore.getBookingById(targetId);
      if (booking) targetLabel = `${booking.referenceNumber} (${booking.eventName})`;
    }

    let fileName: string | null = null;
    let filePath: string | null = null;
    let mimeType: string | null = null;
    let fileSize: number | null = null;

    if (file) {
      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        return NextResponse.json(
          { error: 'Allowed file types: PDF, PNG, JPG, WEBP, or TXT.' },
          { status: 422 }
        );
      }
      if (file.size > 5 * 1024 * 1024) {
        return NextResponse.json({ error: 'File size must be 5 MB or smaller.' }, { status: 422 });
      }

      fileName = file.name;
      mimeType = file.type;
      fileSize = file.size;

      if (isSupabaseConfigured()) {
        const adminClient = createAdminClient();
        if (adminClient) {
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
          const storagePath = `templates/${targetType.toLowerCase()}-${targetId}/${Date.now()}-${safeName}`;
          const buffer = Buffer.from(await file.arrayBuffer());
          const { error: uploadErr } = await adminClient.storage
            .from('booking-documents')
            .upload(storagePath, buffer, { contentType: file.type, upsert: true });
          if (!uploadErr) {
            filePath = storagePath;
          }
        }
      }

      if (!filePath && file.type === 'text/plain' && !contentText) {
        contentText = await file.text();
      }
    }

    const template = await createDocumentTemplate({
      title,
      category,
      description,
      targetType,
      targetId,
      targetLabel,
      contentText,
      fileName,
      filePath,
      mimeType,
      fileSize,
      attachedBy: session.user.email,
    });

    return NextResponse.json({ success: true, template }, { status: 201 });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Create template error:', err);
    return NextResponse.json({ error: 'Failed to attach document template.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const id = new URL(request.url).searchParams.get('id')?.trim();
    if (!id) {
      return NextResponse.json({ error: 'Template id is required.' }, { status: 400 });
    }

    await deleteDocumentTemplate(id, session.user.email);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to remove template.' }, { status: 500 });
  }
}
