import { createHmac, createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const sha256Hex = (message) => createHash('sha256').update(String(message)).digest('hex');
const hmacHex = (secret, message) => createHmac('sha256', String(secret)).update(String(message)).digest('hex');

function safeEqual(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

/** Current client IP (best effort, mirrors the clinic's best-effort approach). */
export function currentIp(headers) {
  const source = headers ?? {};
  const forwarded = source['x-forwarded-for'];
  if (forwarded) {
    const first = String(forwarded).split(',')[0].trim();
    if (first) return first;
  }
  const realIp = source['x-real-ip'];
  if (realIp) return String(realIp).trim();
  const via = source['x-client-ip'];
  if (via) return String(via).trim();
  return '127.0.0.1';
}

/** Issue an HMAC-bound action nonce. */
export function issueNonce(secret, action, subject = '') {
  return hmacHex(secret, subject ? `${action}|${subject}` : action);
}

/** Verify an HMAC action nonce. */
export function verifyNonce(secret, action, token, subject = '') {
  const expected = issueNonce(secret, action, subject);
  if (!token) return false;
  return safeEqual(expected, String(token));
}

/** Portal session nonce bound to a patient id. */
export function portalNonce(portalSecret, patientId) {
  return hmacHex(portalSecret, `ml-portal|${patientId}`);
}

export function verifyPortalNonce(portalSecret, patientId, token) {
  const expected = portalNonce(portalSecret, patientId);
  return Boolean(token) && safeEqual(expected, String(token));
}

/** Mint a single-use 64-hex magic token. */
export function issueMagicToken() {
  const token = randomBytes(32).toString('hex');
  const key = `ml_portal_tk_${sha256Hex(token).slice(0, 40)}`;
  const exp = Math.floor(Date.now() / 1000) + 900;
  return { token, key, exp };
}

const buckets = new Map();

function bucket(key, windowSeconds) {
  const now = Math.floor(Date.now() / 1000);
  let state = buckets.get(key);
  if (!state || state.resetAt < now) {
    state = { count: 0, resetAt: now + windowSeconds };
    buckets.set(key, state);
  }
  return state;
}

/** Consume one slot from a rate-limit bucket. Returns false when limited. */
export function consumeRateLimit(key, max, windowSeconds) {
  const state = bucket(key, windowSeconds);
  if (state.count >= max) return false;
  state.count += 1;
  return true;
}

export function resetRateLimits() {
  buckets.clear();
}
