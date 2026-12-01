import { json, proxyResponse, wpHomeUrl } from '@/lib/wp';

export const dynamic = 'force-dynamic';

const allowed = ['ml_portal', 't', 'kind', 'id'];

export async function GET(request: Request) {
  try {
    const incoming = new URL(request.url);
    const target = new URL(wpHomeUrl);
    for (const key of allowed) {
      const value = incoming.searchParams.get(key);
      if (value !== null) target.searchParams.set(key, value);
    }

    const headers = new Headers();
    const cookie = request.headers.get('cookie');
    if (cookie) headers.set('cookie', cookie);

    const upstream = await fetch(target, {
      headers,
      redirect: 'manual',
      cache: 'no-store',
    });
    return proxyResponse(upstream);
  } catch {
    return json({ message: 'Unable to reach the patient portal right now.' }, 503);
  }
}
