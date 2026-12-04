const WP_ORIGIN = (process.env.WP_ORIGIN ?? 'http://localhost/malumere').replace(/\/$/, '');

export const wpRestBase = `${WP_ORIGIN}/wp-json/ml-clinic/v1/`;
export const wpBridgeBase = `${WP_ORIGIN}/wp-json/ml-frontend/v1/`;
export const wpContactUrl = `${WP_ORIGIN}/wp-json/ml/v1/contact`;
export const wpAdminBase = `${WP_ORIGIN}/wp-json/ml-admin/v1/`;
export const wpHomeUrl = `${WP_ORIGIN}/`;
export const wpBridgeBase = `${WP_ORIGIN}/wp-json/ml-frontend/v1/`;
export const wpContactUrl = `${WP_ORIGIN}/wp-json/ml/v1/contact`;
export const wpAdminBase = `${WP_ORIGIN}/wp-json/ml-admin/v1/`;
export const wpHomeUrl = `${WP_ORIGIN}/`;

const forwardedHeaders = [
  'accept',
  'content-type',
  'cookie',
  'authorization',
  'x-wp-nonce',
  'x-ml-portal',
  'x-admin-token',
  'x-requested-with',
];

/** Build a safe upstream path from a catch-all App Router segment. */
export function joinPath(segments: string[] | undefined): string {
  return (segments ?? [])
    .map((segment) => decodeURIComponent(segment))
    .join('/')
    .replace(/^\/+|\/+$/g, '');
}

/** Copy only headers the WordPress endpoints actually need. */
export function upstreamHeaders(request: Request): Headers {
  const headers = new Headers();
  for (const name of forwardedHeaders) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  return headers;
}

/** Forward Set-Cookie headers without losing multiple values. */
export function copySetCookies(source: Headers, target: Headers): void {
  const withList = source as Headers & { getSetCookie?: () => string[] };
  const cookies = typeof withList.getSetCookie === 'function'
    ? withList.getSetCookie()
    : source.get('set-cookie')
      ? [source.get('set-cookie') as string]
      : [];
  for (const cookie of cookies) target.append('set-cookie', cookie);
}

/**
 * Return an upstream response to the browser while preserving status,
 * content type, redirects and cookies.
 */
export function proxyResponse(upstream: Response): Response {
  const headers = new Headers();
  const contentType = upstream.headers.get('content-type');
  if (contentType) headers.set('content-type', contentType);

  const location = upstream.headers.get('location');
  if (location) headers.set('location', location);

  const contentDisposition = upstream.headers.get('content-disposition');
  if (contentDisposition) headers.set('content-disposition', contentDisposition);

  const cacheControl = upstream.headers.get('cache-control');
  headers.set('cache-control', cacheControl ?? 'no-store');
  headers.set('x-robots-tag', 'noindex, nofollow');

  copySetCookies(upstream.headers, headers);

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers,
  });
}

/** Small JSON helper with consistent no-store behaviour. */
export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, nofollow',
    },
  });
}
