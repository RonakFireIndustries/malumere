import { json, wpBridgeBase, wpContactUrl } from '@/lib/wp';

export const dynamic = 'force-dynamic';

type ContactPayload = {
  name?: string;
  phone?: string;
  email?: string;
  subject?: string;
  message?: string;
  website?: string;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ContactPayload;
    const configResponse = await fetch(`${wpBridgeBase}config`, { cache: 'no-store' });
    if (!configResponse.ok) {
      return json({ message: 'Unable to verify your session. Please try again.' }, 503);
    }
    const config = (await configResponse.json()) as { contactNonce?: string };

    const upstream = await fetch(wpContactUrl, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        nonce: config.contactNonce ?? '',
        name: body.name ?? '',
        phone: body.phone ?? '',
        email: body.email ?? '',
        subject: body.subject ?? '',
        message: body.message ?? '',
        website: body.website ?? '',
      }),
      cache: 'no-store',
    });

    const result = (await upstream.json().catch(() => ({}))) as { message?: string };
    return json(
      {
        success: upstream.ok,
        message:
          result.message ??
          (upstream.ok
            ? 'Thank you. Your message has been sent — we will get back to you shortly.'
            : 'Unable to send your message. Please try again.'),
      },
      upstream.status,
    );
  } catch {
    return json({ message: 'Unable to send your message. Please try again.' }, 500);
  }
}
