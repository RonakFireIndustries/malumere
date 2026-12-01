import { json, proxyResponse, wpBridgeBase } from '@/lib/wp';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const upstream = await fetch(`${wpBridgeBase}config`, { cache: 'no-store' });
    return proxyResponse(upstream);
  } catch {
    return json({ message: 'Unable to reach the clinic services right now.' }, 503);
  }
}
