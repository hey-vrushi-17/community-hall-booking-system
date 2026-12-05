import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_SESSION_COOKIE,
  STAFF_DEVICE_COOKIE,
  signStaffDeviceToken,
  verifyStaffAccessKey,
} from '@/lib/auth/admin-auth';

export async function GET(request: NextRequest) {
  const lock = request.nextUrl.searchParams.get('lock');
  if (lock === '1' || lock === 'true') {
    const response = NextResponse.redirect(new URL('/', request.url));
    response.cookies.delete(STAFF_DEVICE_COOKIE);
    response.cookies.delete(ADMIN_SESSION_COOKIE);
    return response;
  }

  const key = request.nextUrl.searchParams.get('key') || '';
  if (!verifyStaffAccessKey(key)) {
    return new NextResponse('Not Found', { status: 404 });
  }

  const token = signStaffDeviceToken();
  if (!token) {
    return NextResponse.json(
      { error: 'Staff portal access secret is not configured on the server.' },
      { status: 500 }
    );
  }

  const response = NextResponse.redirect(new URL('/admin/login', request.url));
  response.cookies.set(STAFF_DEVICE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365, // 1 year on this browser
  });

  return response;
}
