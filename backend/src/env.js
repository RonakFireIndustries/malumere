import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, '..');

function parseEnvFile(filePath) {
  const out = {};
  let raw;
  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch {
    return out;
  }
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const withoutExport = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed;
    const eq = withoutExport.indexOf('=');
    if (eq < 0) continue;
    const key = withoutExport.slice(0, eq).trim();
    let value = withoutExport.slice(eq + 1).trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    } else {
      const hashAt = value.indexOf(' #');
      if (hashAt >= 0) value = value.slice(0, hashAt).trim();
    }
    if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) && !Object.prototype.hasOwnProperty.call(out, key)) {
      out[key] = value;
    }
  }
  return out;
}

const fileValues = {};
for (const candidate of [path.resolve(backendDir, '.env'), path.resolve(backendDir, '..', '.env')]) {
  Object.assign(fileValues, parseEnvFile(candidate));
}

function get(key, defaultValue = '') {
  const raw = process.env[key];
  if (raw !== undefined && raw !== null && raw !== '') return String(raw);
  const fileValue = fileValues[key];
  if (fileValue !== undefined && fileValue !== '') return String(fileValue);
  return String(defaultValue ?? '');
}

async function loadSecret(key, fallbackFile) {
  const value = get(key, '').trim();
  if (value) return value;
  try {
    if (fs.existsSync(fallbackFile)) {
      const stored = fs.readFileSync(fallbackFile, 'utf8').trim();
      if (stored) return stored;
    }
  } catch {
    /* ignore */
  }
  const secret = randomBytes(32).toString('hex');
  try {
    fs.mkdirSync(path.dirname(fallbackFile), { recursive: true });
    fs.writeFileSync(fallbackFile, secret, { mode: 0o600 });
  } catch {
    /* ignore */
  }
  console.warn(`[ml-backend] Generated new ${key} secret at ${fallbackFile}. Set ${key} explicitly to keep it stable.`);
  return secret;
}

const portalSecret = await loadSecret('ML_PORTAL_SECRET', path.resolve(backendDir, '.ml_local_secret'));
const nonceSecret = await loadSecret('ML_NONCE_SECRET', path.resolve(backendDir, '.ml_local_secret2'));

function razorpayRaw() {
  const keyId = get('RAZORPAY_KEY_ID', '').trim();
  const keySecret = get('RAZORPAY_KEY_SECRET', '').trim();
  const mode = get('RAZORPAY_MODE', '').trim().toLowerCase();
  const resolvedMode = !['', 'off', 'test', 'live'].includes(mode)
    ? keyId.startsWith('rzp_live_') ? 'live' : keyId.startsWith('rzp_test_') ? 'test' : ''
    : mode;
  return { keyId, keySecret, mode: resolvedMode, configured: Boolean(keyId && keySecret) };
}

export const env = {
  get,
  backendDir,
  fileValues,
  secrets: { portalSecret, nonceSecret },
  admin: {
    user: get('ADMIN_USER', 'admin'),
    password: get('ADMIN_PASSWORD', 'admin123'),
  },
  razorpay: razorpayRaw,
  mail: {
    host: get('SMTP_HOST', ''),
    port: Number(get('SMTP_PORT', '587')),
    user: get('SMTP_USER', ''),
    pass: get('SMTP_PASS', ''),
    from: get('SMTP_FROM', ''),
  },
};

export const DB = {
  host: get('DB_HOST', 'localhost'),
  port: Number(get('DB_PORT', '3306')),
  user: get('DB_USER', 'root'),
  password: get('DB_PASSWORD', ''),
  database: get('DB_NAME', 'malumere'),
};

export const ML = {
  frontendUrl: get('ML_FRONTEND_URL', 'http://localhost:3000').replace(/\/$/, ''),
  nonceSecret,
  portalSecret,
  gmtOffsetSeconds: Number(get('GMT_OFFSET', '0')) * 3600,
};
