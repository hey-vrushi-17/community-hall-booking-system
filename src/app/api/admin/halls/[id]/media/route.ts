import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { requireAdminOnly } from '@/lib/auth/admin-auth';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getHallById, updateHall } from '@/lib/services/hall-service';

const BUCKET_NAME = 'hall-images';
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB (supports panoramic / floor plans)
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function matchesImageMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 4) return false;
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

function getExtForMime(mimeType: string): string {
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  return 'jpg';
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdminOnly();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const { id } = await context.params;
    const hall = await getHallById(id);
    if (!hall) {
      return NextResponse.json({ error: 'Hall not found.' }, { status: 404 });
    }

    const contentType = request.headers.get('content-type') || '';

    // Support both multipart file upload (Supabase Storage) and URL-based media addition
    let mediaType: 'GALLERY' | 'PANORAMA' | 'FLOOR_PLAN' = 'GALLERY';
    let finalUrl = '';
    let alt = `${hall.name} view`;
    let label = '360° Hall Panorama';

    if (contentType.includes('multipart/form-data')) {
      if (!isSupabaseConfigured()) {
        return NextResponse.json(
          { error: 'Supabase Storage is not configured. Add an image URL instead.' },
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
      const rawType = String(formData.get('mediaType') || 'GALLERY').toUpperCase();
      if (rawType === 'PANORAMA' || rawType === 'FLOOR_PLAN' || rawType === 'GALLERY') {
        mediaType = rawType;
      }
      alt = String(formData.get('alt') || '').trim() || alt;
      label = String(formData.get('label') || '').trim() || label;

      if (!(file instanceof File)) {
        return NextResponse.json({ error: 'Please select an image file to upload.' }, { status: 400 });
      }
      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        return NextResponse.json(
          { error: 'Unsupported file type. Only JPG, PNG, and WEBP images are allowed.' },
          { status: 422 }
        );
      }
      if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
        return NextResponse.json(
          { error: 'Image size must be between 1 byte and 10 MB.' },
          { status: 422 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      if (!matchesImageMagicBytes(buffer, file.type)) {
        return NextResponse.json(
          { error: 'File contents do not match the declared image format.' },
          { status: 422 }
        );
      }

      const { data: buckets } = await adminClient.storage.listBuckets();
      if (!buckets?.some((b) => b.name === BUCKET_NAME)) {
        await adminClient.storage.createBucket(BUCKET_NAME, {
          public: true,
          fileSizeLimit: MAX_IMAGE_BYTES,
          allowedMimeTypes: Array.from(ALLOWED_MIME_TYPES),
        });
      }

      const ext = getExtForMime(file.type);
      const storagePath = `${hall.id}/${mediaType.toLowerCase()}/${randomUUID()}.${ext}`;
      const { error: uploadErr } = await adminClient.storage
        .from(BUCKET_NAME)
        .upload(storagePath, buffer, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadErr) {
        return NextResponse.json(
          { error: uploadErr.message || 'Failed to upload image to Supabase Storage.' },
          { status: 500 }
        );
      }

      const { data: publicUrlData } = adminClient.storage
        .from(BUCKET_NAME)
        .getPublicUrl(storagePath);
      finalUrl = publicUrlData.publicUrl;
    } else {
      const body = await request.json().catch(() => ({}));
      const rawType = String(body.mediaType || 'GALLERY').toUpperCase();
      if (rawType === 'PANORAMA' || rawType === 'FLOOR_PLAN' || rawType === 'GALLERY') {
        mediaType = rawType;
      }
      finalUrl = typeof body.url === 'string' ? body.url.trim() : '';
      alt = typeof body.alt === 'string' && body.alt.trim() ? body.alt.trim() : alt;
      label = typeof body.label === 'string' && body.label.trim() ? body.label.trim() : label;

      if (!finalUrl || (!/^https?:\/\//i.test(finalUrl) && !finalUrl.startsWith('/'))) {
        return NextResponse.json({ error: 'A valid image URL is required.' }, { status: 422 });
      }
    }

    const actor = { id: session.user.id, email: session.user.email };
    let updatedHall = hall;

    if (mediaType === 'GALLERY') {
      const nextImages = [...(hall.images || []), { url: finalUrl, alt }];
      updatedHall = (await updateHall(hall.id, { images: nextImages }, actor)) || hall;
    } else if (mediaType === 'PANORAMA') {
      const nextPanos = [...(hall.panoramicImages || []), { url: finalUrl, alt, label }];
      updatedHall =
        (await updateHall(hall.id, { panoramicImages: nextPanos }, actor)) || hall;
    } else {
      updatedHall = (await updateHall(hall.id, { floorPlanUrl: finalUrl }, actor)) || hall;
    }

    return NextResponse.json({
      success: true,
      url: finalUrl,
      mediaType,
      hall: updatedHall,
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    const message = err instanceof Error ? err.message : 'Failed to upload hall media.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdminOnly();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const { id } = await context.params;
    const hall = await getHallById(id);
    if (!hall) {
      return NextResponse.json({ error: 'Hall not found.' }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const mediaType = String(body.mediaType || '').toUpperCase();
    const url = typeof body.url === 'string' ? body.url.trim() : '';
    const actor = { id: session.user.id, email: session.user.email };

    let updatedHall = hall;
    if (mediaType === 'GALLERY' && url) {
      const nextImages = (hall.images || []).filter((img) => img.url !== url);
      updatedHall = (await updateHall(hall.id, { images: nextImages }, actor)) || hall;
    } else if (mediaType === 'PANORAMA' && url) {
      const nextPanos = (hall.panoramicImages || []).filter((p) => p.url !== url);
      updatedHall =
        (await updateHall(hall.id, { panoramicImages: nextPanos }, actor)) || hall;
    } else if (mediaType === 'FLOOR_PLAN') {
      updatedHall = (await updateHall(hall.id, { floorPlanUrl: null }, actor)) || hall;
    } else {
      return NextResponse.json({ error: 'Invalid media deletion request.' }, { status: 400 });
    }

    return NextResponse.json({ success: true, hall: updatedHall });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to remove hall media.' }, { status: 500 });
  }
}
