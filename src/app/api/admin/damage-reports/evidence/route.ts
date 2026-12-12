import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getBookingById } from '@/lib/services/booking-store';
import { getDamageReportById } from '@/lib/services/damage-report-store';

const BUCKET_NAME = 'damage-evidence';
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_{2,}/g, '_').slice(0, 80);
}

function matchesMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 4) return false;
  if (mimeType === 'application/pdf') return buf.subarray(0, 4).toString('ascii') === '%PDF';
  if (mimeType === 'image/jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (mimeType === 'image/png') return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  if (mimeType === 'image/webp') {
    return buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  return false;
}

export async function POST(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json(
        { error: 'Unauthorized: Only authorized staff can upload inspection evidence.' },
        { status: 403 }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json({ error: 'Supabase storage is not configured.' }, { status: 503 });
    }

    const adminClient = createAdminClient();
    if (!adminClient) {
      return NextResponse.json({ error: 'Storage client unavailable.' }, { status: 503 });
    }

    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Please select a file.' }, { status: 400 });
    }

    if (!ALLOWED_MIME.has(file.type)) {
      return NextResponse.json(
        { error: 'Unsupported file type. Only PDF, JPG, PNG, and WEBP are allowed.' },
        { status: 422 }
      );
    }

    if (file.size <= 0 || file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'File must be between 1 byte and 5 MB.' }, { status: 422 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (!matchesMagicBytes(buffer, file.type)) {
      return NextResponse.json(
        { error: 'File contents do not match declared file type.' },
        { status: 422 }
      );
    }

    const { data: buckets } = await adminClient.storage.listBuckets();
    if (!buckets?.some((b) => b.name === BUCKET_NAME)) {
      await adminClient.storage.createBucket(BUCKET_NAME, {
        public: false,
        fileSizeLimit: MAX_BYTES,
        allowedMimeTypes: Array.from(ALLOWED_MIME),
      });
    }

    const id = randomUUID();
    const storagePath = `inspections/${id}-${sanitizeFileName(file.name || 'evidence')}`;
    const { error: uploadError } = await adminClient.storage
      .from(BUCKET_NAME)
      .upload(storagePath, buffer, { contentType: file.type, upsert: false });

    if (uploadError) {
      return NextResponse.json({ error: uploadError.message }, { status: 500 });
    }

    return NextResponse.json(
      {
        evidence: {
          id,
          name: file.name,
          path: storagePath,
          size: file.size,
          mimeType: file.type,
        },
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Evidence upload error:', err);
    return NextResponse.json({ error: 'Failed to upload evidence.' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const reportId = searchParams.get('reportId')?.trim() || '';
    const filePath = searchParams.get('path')?.trim() || '';

    if (!reportId || !filePath) {
      return NextResponse.json({ error: 'reportId and path are required.' }, { status: 400 });
    }

    const report = await getDamageReportById(reportId);
    if (!report) {
      return NextResponse.json({ error: 'Damage report not found.' }, { status: 404 });
    }

    let isAuthorized = false;
    const adminSession = await getAdminSession();
    if (adminSession.isAuthenticated) {
      isAuthorized = true;
    } else if (isSupabaseConfigured()) {
      const booking = await getBookingById(report.bookingId);
      const supabase = await createClient();
      const { data: authData } = supabase
        ? await supabase.auth.getUser()
        : { data: { user: null } };
      const user = authData?.user;
      if (
        user &&
        booking &&
        ((booking.userId && user.id === booking.userId) ||
          (user.email && user.email.toLowerCase() === booking.requesterEmail.toLowerCase()))
      ) {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      return NextResponse.json(
        { error: 'Forbidden: Only the booking user and authorized staff can access report evidence.' },
        { status: 403 }
      );
    }

    const matched = report.evidence.find((e) => e.path === filePath);
    if (!matched) {
      return NextResponse.json({ error: 'Evidence file not found on this report.' }, { status: 404 });
    }

    const adminClient = createAdminClient();
    if (!adminClient) {
      return NextResponse.json({ error: 'Storage client unavailable.' }, { status: 503 });
    }

    const { data: signed, error: signErr } = await adminClient.storage
      .from(BUCKET_NAME)
      .createSignedUrl(filePath, 60, { download: matched.name });

    if (signErr || !signed?.signedUrl) {
      return NextResponse.json({ error: 'Unable to generate signed URL.' }, { status: 500 });
    }

    return NextResponse.redirect(signed.signedUrl);
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to access evidence.' }, { status: 500 });
  }
}
