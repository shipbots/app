import { auth } from '@/auth';
import { NextResponse } from 'next/server';
import { verifyMobileToken } from '@/lib/mobile-auth';

/** Only same-site paths ("/x", not "//host" or "https://…") may be returned to. */
function safeReturnPath(value: string | null): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return null;
  return value;
}

export default auth(async (req) => {
  const { pathname } = req.nextUrl;
  const isAuthenticated = !!req.auth;

  // Always allow NextAuth's own endpoints
  if (pathname.startsWith('/api/auth')) return NextResponse.next();

  // Mobile app: a valid signed Bearer token authenticates API calls without a
  // NextAuth session cookie. Only checked for /api/* requests that carry a
  // Bearer, so web (cookie) traffic is unaffected and pays no verify cost.
  if (pathname.startsWith('/api/')) {
    const m = /^Bearer\s+(.+)$/i.exec(req.headers.get('authorization') || '');
    if (m && (await verifyMobileToken(m[1]))) return NextResponse.next();
  }

  // Always allow health-check endpoints so Vercel cron can hit them
  // (and so external monitors can probe without a session).
  if (pathname.startsWith('/api/health')) return NextResponse.next();

  // DocuSign contract intake (Zapier POST → /api/docusign/ingest, or DocuSign
  // Connect → /api/docusign/webhook). These are server-to-server callers with no
  // NextAuth session; each authenticates itself (shared secret / HMAC signature).
  if (pathname.startsWith('/api/docusign')) return NextResponse.next();

  // Always allow public static assets
  if (
    pathname.startsWith('/_next') ||
    pathname === '/favicon.ico' ||
    pathname === '/shipbots-icon.png' ||
    pathname.startsWith('/mini-apps/')
  ) {
    return NextResponse.next();
  }

  // Privacy policy is public — Chrome Web Store reviewers need to view
  // it without logging in, and the URL is linked from the extension's
  // store listing where anonymous visitors also land.
  if (pathname === '/privacy') return NextResponse.next();

  if (!isAuthenticated) {
    // API routes: return 401 JSON (client-side fetch can handle this)
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    // Page routes: redirect to login, remembering where to come back to (e.g.
    // the mobile app's /mobile-login token handoff).
    if (pathname !== '/login') {
      const loginUrl = new URL('/login', req.url);
      if (pathname !== '/') loginUrl.searchParams.set('callbackUrl', pathname + req.nextUrl.search);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // From here on we know the user is authenticated.
  const isAdmin = Boolean((req.auth?.user as { isAdmin?: boolean } | undefined)?.isAdmin);
  const homeForRole = isAdmin ? '/onboarding' : '/customer-service';

  // If already logged in, redirect away from login page
  if (pathname === '/login') {
    const back = safeReturnPath(req.nextUrl.searchParams.get('callbackUrl'));
    return NextResponse.redirect(new URL(back ?? homeForRole, req.url));
  }

  // Root → role-aware landing page
  if (pathname === '/') {
    return NextResponse.redirect(new URL(homeForRole, req.url));
  }

  // Admin-only sections — bounce non-admins back to Customer Service so they
  // get a friendly route instead of a 404.
  if (!isAdmin && (pathname.startsWith('/onboarding') || pathname.startsWith('/settings'))) {
    return NextResponse.redirect(new URL('/customer-service', req.url));
  }

  return NextResponse.next();
});

export const config = {
  // Run on all routes except Next.js internals and static files
  matcher: ['/((?!_next/static|_next/image|shipbots-icon.png|favicon.ico|mini-apps/).*)'],
};
