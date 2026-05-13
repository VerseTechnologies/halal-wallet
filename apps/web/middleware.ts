import { NextResponse, type NextRequest } from 'next/server';

/**
 * Auth gate.
 *
 * The actual access token is kept in memory + localStorage (see lib/api/client).
 * We additionally set a `zubbi.auth=1` cookie when tokens are stored, so the
 * middleware can gate protected routes without seeing the token itself.
 *
 * Public paths:
 *   /           — landing
 *   /login      /signup   /verify-otp
 *   /_next/*    /api/*    /favicon.ico  /assets/*
 *
 * Note: /onboarding is NOT public — an unauthenticated user hitting it
 * is redirected to /login?next=/onboarding.
 */

const PUBLIC_PATHS = ['/', '/login', '/signup', '/verify-otp'];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Always let static/internal traffic through.
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/assets') ||
    pathname === '/favicon.ico'
  ) {
    return NextResponse.next();
  }

  const isPublic = PUBLIC_PATHS.includes(pathname);
  const authed = req.cookies.get('zubbi.auth')?.value === '1';

  if (!authed && !isPublic) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('next', pathname);
    return NextResponse.redirect(url);
  }

  // If already authed and visiting an auth-only page, send to dashboard.
  if (authed && (pathname === '/login' || pathname === '/signup')) {
    const url = req.nextUrl.clone();
    url.pathname = '/dashboard';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|assets).*)'],
};
