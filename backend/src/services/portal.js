import { one, query, run } from '../db.js';
import { ML, env } from '../env.js';
import { createHmac, createHash } from 'node:crypto';
import phpUnserialize from '../phpSerialize.js';
import { issueMagicToken } from '../security.js';
import { audit } from './patients.js';
import { loadSettings } from './settings.js';
import { mlMoney } from '../util.js';

export const MAGIC_TTL_SECONDS = 900;
export const SESSION_TTL_SECONDS = 7200;
export const LOGIN_RATE_MAX = 5;
export const LOGIN_RATE_WINDOW_SECONDS = 900;
export const LOGIN_NONCE_ACTION = 'ml_portal_login';

function serializeMagic(pid, exp) {
  return `a:2:{s:3:"pid";i:${Number(pid)};s:3:"exp";i:${Math.floor(exp)};}`;
}

export function sessionCookieValue(portalSecret, patientId) {
  const pid = Number(patientId) || 0;
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const sig = createHmac('sha256', portalSecret).update(`${pid}|${exp}`).digest('hex');
  return `${pid}.${exp}.${sig}`;
}

export function verifySessionCookie(portalSecret, value) {
  const match = /^(\d+)\.(\d+)\.([a-f0-9]{64})$/.exec(String(value ?? ''));
  if (!match) return null;
  const pid = Number(match[1]);
  const exp = Number(match[2]);
  const sig = match[3];
  const expected = createHmac('sha256', portalSecret).update(`${pid}|${exp}`).digest('hex');
  if (sig !== expected) return null;
  if (exp < Math.floor(Date.now() / 1000)) return null;
  return pid;
}

export async function consumeMagicToken(token) {
  const cleanToken = String(token ?? '');
  const tokenMatch = /^[a-f0-9]{64}$/.test(cleanToken);
  if (!tokenMatch) return { patient: null };
  const key = `ml_portal_tk_${createHash('sha256').update(cleanToken).digest('hex').slice(0, 40)}`;
  const rows = await query('SELECT option_value FROM wp_options WHERE option_name = ?', [key]);
  const value = rows[0]?.option_value;
  await run('DELETE FROM wp_options WHERE option_name = ?', [key]);
  if (!value) return { patient: null };
  const data = phpUnserialize(value);
  const exp = Number(data?.exp ?? 0);
  const pid = Number(data?.pid ?? 0);
  if (!pid || !exp || exp < Math.floor(Date.now() / 1000)) return { patient: null };
  const patient = await one(
    'SELECT id, patient_uid, first_name, last_name, email, phone, status, date_of_birth, gender, address, city FROM wp_ml_patients WHERE id = ?',
    [pid],
  );
  if (!patient || String(patient.status) !== 'active') return { patient: null };
  return { patient };
}

export async function issueMagicTokenForPatient(patientId) {
  const magic = issueMagicToken();
  const key = magic.key;
  const value = serializeMagic(patientId, magic.exp);
  await run(
    'INSERT INTO wp_options (option_name, option_value, autoload) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE option_value = ?',
    [key, value, value],
  );
  return magic;
}

export function portalNonceValue(portalSecret, patientId) {
  return createHmac('sha256', portalSecret).update(`ml-portal|${patientId}`).digest('hex');
}

export async function verifyPortalNonceValue(portalSecret, patientId, token) {
  const expected = portalNonceValue(portalSecret, patientId);
  return Boolean(token) && expected === String(token);
}

export async function findPayment(patientId) {
  const rows = await query(
    `SELECT * FROM wp_ml_invoices WHERE patient_id = ? AND payment_status NOT IN ('paid','void') ORDER BY invoice_date DESC, id DESC LIMIT 1`,
    [Number(patientId) || 0],
  );
  const invoice = rows[0];
  if (!invoice) return null;
  const balance = Number(invoice.balance_amount ?? 0);
  const settings = await loadSettings();
  const currency = String(settings?.billing?.currency ?? 'INR');
  return {
    invoiceId: Number(invoice.id),
    amount: Math.round(balance * 100) / 100,
    currency,
    label: mlMoney(balance, currency),
  };
}

export async function buildSession(patient) {
  const { renderDashboardHtml } = await import('./portalHtml.js');
  const name = `${String(patient.first_name ?? '')} ${String(patient.last_name ?? '')}`.trim();
  const html = await renderDashboardHtml(patient);
  const portalNonce = portalNonceValue(env.secrets.portalSecret, patient.id);
  const payment = await findPayment(patient.id);
  const settings = await loadSettings();
  const clinicName = String(settings?.clinic?.clinic_name ?? 'Ma Lumière Clinic');
  return {
    patient: { name, uid: String(patient.patient_uid ?? '') },
    html,
    portalNonce,
    clinicName,
    payment,
  };
}
