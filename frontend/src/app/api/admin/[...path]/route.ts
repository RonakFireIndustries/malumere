import { joinPath, json, proxyResponse, wpAdminBase, upstreamHeaders } from '@/lib/wp';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ path: string[] }> };

async function handle(request: Request, context: Context) {
  try {
    const { path } = await context.params;
    const incoming = new URL(request.url);
    const target = new URL(`${wpAdminBase}${joinPath(path)}`);
    incoming.searchParams.forEach((value, key) => target.searchParams.append(key, value));

    const headers = upstreamHeaders(request);
    const init: RequestInit = {
      method: request.method,
      headers,
      redirect: 'manual',
      cache: 'no-store',
    };
    if (!['GET', 'HEAD'].includes(request.method)) {
      init.body = await request.arrayBuffer();
    }

    const upstream = await fetch(target, init);
    return proxyResponse(upstream);
  } catch {
    return json({ data: { message: 'Unable to reach the clinic services right now.' } }, 503);
  }
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const DELETE = handle;
