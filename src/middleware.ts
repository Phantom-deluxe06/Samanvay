import { NextResponse, type NextRequest } from 'next/server';

/**
 * Pages of the dashboard need a session cookie; without one, go to the login page.
 * (The token itself is verified by every API call on the server; pages hold no data of their own.)
 */
export function middleware(req: NextRequest) {
  if (process.env.NEXT_PUBLIC_API_MODE === 'mock') return NextResponse.next();
  if (req.cookies.get('samanvay_token')?.value) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = `?next=${encodeURIComponent(req.nextUrl.pathname + req.nextUrl.search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/overview/:path*', '/cases/:path*', '/overlaps/:path*', '/trusts/:path*', '/institutions/:path*', '/needs-confirmation/:path*', '/reports/:path*', '/sla/:path*', '/audit/:path*', '/settings/:path*'],
};
