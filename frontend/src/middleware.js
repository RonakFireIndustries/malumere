import { NextResponse } from 'next/server';

const CANONICAL_HOST = 'www.ma-lumiere.in';

export function middleware(request) {
  const host = request.headers.get('host') || '';
  const proto = request.headers.get('x-forwarded-proto') || request.nextUrl.protocol.replace(':', '');

  // Skip local/dev hosts.
  if (host.includes('localhost') || host.startsWith('127.0.0.1') || host.startsWith('0.0.0.0')) {
    return NextResponse.next();
  }

  const isWrongHost = host === 'ma-lumiere.in';
  const isWrongProto = proto === 'http';

  if (isWrongHost || isWrongProto) {
    const url = request.nextUrl.clone();
    url.protocol = 'https:';
    url.host = CANONICAL_HOST;
    url.port = '';
    return NextResponse.redirect(url, 301);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|assets|uploads|.*\\..*).*)'],
};
