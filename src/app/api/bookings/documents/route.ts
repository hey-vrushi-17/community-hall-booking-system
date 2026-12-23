import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { getBookingById } from '@/lib/services/booking-store';
import {
  attachReplacementDocument,
  getBookingDocumentsWithStatus,
} from '@/lib/services/document-verification-service';

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const BUCKET_NAME = 'booking-documents';

function sanitizeFileName(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_{2,}/g, '_')
    .slice(0, 80);
}

function matchesMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 4) return false;
  if (mimeType === 'application/pdf') {
    return buf.subarray(0, 4).toString('ascii') === '%PDF';
  }
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mimeType === 'image/webp') {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

async function ensurePrivateBucket(adminClient: NonNullable<ReturnType<typeof createAdminClient>>) {
  const { data: buckets } = await adminClient.storage.listBuckets();
  const exists = buckets?.some((b) => b.name === BUCKET_NAME);
  if (!exists) {
    await adminClient.storage.createBucket(BUCKET_NAME, {
      public: false,
      fileSizeLimit: MAX_DOCUMENT_BYTES,
      allowedMimeTypes: Array.from(ALLOWED_MIME_TYPES),
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { error: 'Document storage requires Supabase configuration.' },
        { status: 503 }
      );
    }

    const adminClient = createAdminClient();
    if (!adminClient) {
      return NextResponse.json(
        { error: 'Server storage credentials are not configured.' },
        { status: 503 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Please select a file to upload.' }, { status: 400 });
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: 'Unsupported file type. Only PDF, JPG, PNG, and WEBP files are allowed.' },
        { status: 422 }
      );
    }

    if (file.size <= 0 || file.size > MAX_DOCUMENT_BYTES) {
      return NextResponse.json(
        { error: 'File size must be between 1 byte and 5 MB.' },
        { status: 422 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (!matchesMagicBytes(buffer, file.type)) {
      return NextResponse.json(
        { error: 'File contents do not match the declared file type.' },
        { status: 422 }
      );
    }

    await ensurePrivateBucket(adminClient);

    const id = randomUUID();
    const safeName = sanitizeFileName(file.name || 'document');
    const storagePath = `submissions/${id}-${safeName}`;

    const { error: uploadError } = await adminClient.storage
      .from(BUCKET_NAME)
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    const bookingId = formData.get('bookingId')?.toString().trim() || '';
    const requirementLabel = formData.get('requirementLabel')?.toString().trim() || undefined;

    if (uploadError) {
      console.error('Supabase storage upload error:', uploadError);
      return NextResponse.json(
        { error: `Upload failed: ${uploadError.message}` },
        { status: 500 }
      );
    }

    const uploadedDoc = {
      id,
      name: file.name,
      path: storagePath,
      size: file.size,
      mimeType: file.type,
      requirementLabel,
      verificationStatus: 'PENDING_REVIEW' as const,
    };

    if (bookingId) {
      const booking = await getBookingById(bookingId);
      if (!booking) {
        return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
      }
      const adminSession = await getAdminSession();
      let actorEmail = adminSession.user?.email || '';
      let isAuthorized = adminSession.isAuthenticated;

      if (!isAuthorized) {
        const supabase = await createClient();
        const { data: authData } = supabase
          ? await supabase.auth.getUser()
          : { data: { user: null } };
        const user = authData?.user;
        if (
          user &&
          ((booking.userId && user.id === booking.userId) ||
            (user.email && user.email.toLowerCase() === booking.requesterEmail.toLowerCase()))
        ) {
          isAuthorized = true;
          actorEmail = user.email || booking.requesterEmail;
        }
      }
      if (!isAuthorized) {
        return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
      }

      const attached = await attachReplacementDocument({
        bookingId,
        document: uploadedDoc,
        actorEmail: actorEmail || booking.requesterEmail,
      });
      return NextResponse.json({ document: attached }, { status: 201 });
    }

    return NextResponse.json(
      {
        document: uploadedDoc,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Document upload error:', err);
    return NextResponse.json({ error: 'Failed to upload document.' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const bookingId = searchParams.get('bookingId')?.trim() || '';
    const docPath = searchParams.get('path')?.trim() || '';

    if (!bookingId) {
      return NextResponse.json({ error: 'bookingId is required.' }, { status: 400 });
    }

    const booking = await getBookingById(bookingId);
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }

    // Access control: Only authorized staff/admin OR the authenticated applicant
    let isAuthorized = false;
    const adminSession = await getAdminSession();
    if (adminSession.isAuthenticated) {
      isAuthorized = true;
    } else if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const { data: authData } = supabase
        ? await supabase.auth.getUser()
        : { data: { user: null } };
      const user = authData?.user;
      if (
        user &&
        ((booking.userId && user.id === booking.userId) ||
          (user.email && user.email.toLowerCase() === booking.requesterEmail.toLowerCase()))
      ) {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      return NextResponse.json(
        { error: 'Forbidden: Only the applicant and authorized staff can access booking documents.' },
        { status: 403 }
      );
    }

    const docs = await getBookingDocumentsWithStatus(bookingId);
    if (!docPath) {
      return NextResponse.json({ documents: docs }, { headers: { 'Cache-Control': 'no-store' } });
    }

    const matchedDoc = docs.find((d) => d.path === docPath);
    if (!matchedDoc) {
      return NextResponse.json({ error: 'Document not linked to this booking.' }, { status: 404 });
    }

    const adminClient = createAdminClient();
    if (!adminClient) {
      return NextResponse.json({ error: 'Storage client unavailable.' }, { status: 503 });
    }

    const { data: signed, error: signError } = await adminClient.storage
      .from(BUCKET_NAME)
      .createSignedUrl(docPath, 60, { download: matchedDoc.name });

    if (signError || !signed?.signedUrl) {
      return NextResponse.json(
        { error: signError?.message || 'Unable to generate secure download link.' },
        { status: 500 }
      );
    }

    return NextResponse.redirect(signed.signedUrl);
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Document download error:', err);
    return NextResponse.json({ error: 'Failed to access document.' }, { status: 500 });
  }
}
