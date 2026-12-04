export type AdminResult<T> = { ok: boolean; status: number; data: T };

export const ADMIN_SESSION_EXPIRED_EVENT = 'ml-admin-session-expired';

/**
 * Call the backend admin API through the Next.js same-origin proxy,
 * sending the admin session bearer token.
 */
export async function adminRequest<T>(token: string, path: string, init?: RequestInit): Promise<AdminResult<T>> {
  const response = await fetch(`/api/admin${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  });
  const text = await response.text();
  let data: T;
  try {
    data = text ? (JSON.parse(text) as T) : ({} as T);
  } catch {
    data = {} as T;
  }

  const payload = (data ?? {}) as T & { message?: string; data?: { message?: string } };
  if (!payload.message && payload.data?.message) {
    payload.message = payload.data.message;
  }

  // A 401 means the stored session token is no longer valid (for example,
  // the backend restarted). Clear it and let the app return to the login form.
  if (response.status === 401 && path !== '/auth/login' && typeof window !== 'undefined') {
    writeAdminToken(null);
    window.dispatchEvent(new Event(ADMIN_SESSION_EXPIRED_EVENT));
  }

  return { ok: response.ok, status: response.status, data: data ?? ({} as T) };
}

export async function adminLogin(username: string, password: string): Promise<{ ok: boolean; status: number; data: { token?: string; expires_at?: number; admin?: { name?: string }; message?: string } }> {
  const result = await adminRequest<{ token?: string; expires_at?: number; admin?: { name?: string }; message?: string }>('', '/auth/login', {
    method: 'POST',
    // Send both keys so this works with the new username field and the
    // original email-based backend handler during rollout.
    body: JSON.stringify({ username, email: username, password }),
  });
  if (result.ok && result.data.token) {
    writeAdminToken(result.data.token);
    /** Force immediate token read from localStorage after login */
    const immediateToken = readAdminToken();
    return { ok: true, status: result.status, data: { token: immediateToken ?? result.data.token, expires_at: result.data.expires_at, admin: result.data.admin, message: result.data.message } };
  }
  return { ok: false, status: result.status, data: { message: result.data?.message ?? 'Unable to sign in. Please check your credentials.' } };
}

export async function adminLogout(token: string): Promise<{ ok: boolean; status: number; data: { ok?: boolean; message?: string } }> {
  const result = await adminRequest<{ ok?: boolean }>('', '/auth/logout', { method: 'POST' });
  return { ok: result.ok, status: result.status, data: result.data ?? {} };
}

export const ADMIN_TOKEN_STORAGE_KEY = 'ml_admin_token';

export function readAdminToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeAdminToken(token: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (token) window.localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
    else window.localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
