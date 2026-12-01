import { json, wpBridgeBase } from '@/lib/wp';

export const dynamic = 'force-dynamic';

type LoginPayload = {
  nonce?: string;
  email?: string;
  phone?: string;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as LoginPayload;
    const configResponse = await fetch(`${wpBridgeBase}config`, { cache: 'no-store' });
    if (!configResponse.ok) {
      return json({ message: 'Unable to verify your session. Please try again.' }, 503);
    }
    const config = (await configResponse.json()) as { portalLoginNonce?: string };

    const upstream = await fetch(`${wpBridgeBase}portal/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        nonce: config.portalLoginNonce ?? '',
        email: body.email ?? '',
        phone: body.phone ?? '',
      }),
      cache: 'no-store',
    });

    const result = (await upstream.json().catch(() => ({}))) as { message?: string };
    return json(
      {
        success: upstream.ok,
        message:
          result.message ??
          'If a matching record exists, a sign-in link has been sent to that email address. It expires in 15 minutes.',
      },
      upstream.status,
    );
  } catch {
    return json({ message: 'Unable to request a sign-in link right now.' }, 500);
  }
}
