import { json, proxyResponse, upstreamHeaders, wpBridgeBase } from '@/lib/wp';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const headers = new Headers();
    const cookie = request.headers.get('cookie');
    if (cookie) headers.set('cookie', cookie);

    const upstream = await fetch(`${wpBridgeBase}portal/session`, {
      headers,
      redirect: 'manual',
      cache: 'no-store',
    });
    return proxyResponse(upstream);
  } catch {
    return json({ message: 'Unable to reach the patient portal right now.' }, 503);
  }
}
