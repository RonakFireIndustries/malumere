import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { one, query } from '../db.js';
import { env } from '../env.js';
import { audit } from './patients.js';
import { STATUSES, transition as transitionAppointment } from './appointments.js';
import { listPatients, getPatient } from './patients.js';
import { listInvoices, getInvoice, itemsForInvoice, recalc } from './invoices.js';
import { listInventoryItems, getInventoryItem, createInventoryItem, updateInventoryItem, adjustInventoryStock } from './inventory.js';

import { isValidDate } from '../util.js';

const ADMIN_TOKEN_TTL_SECONDS = 8 * 60 * 60;
const PRESCRIPTION_STATUSES = ['draft', 'final', 'cancelled'];
const PRESCRIPTION_PREFIX = 'ML-PRE-';

const adminSessions = new Map();

function safeEqual(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

/** Issue a signed, expiring admin session token. */
export function issueAdminToken() {
  const token = randomBytes(32).toString('hex');
  const exp = Math.floor(Date.now() / 1000) + ADMIN_TOKEN_TTL_SECONDS;
  adminSessions.set(token, { exp });
  return token;
}

/** Verify an admin session token. */
export function verifyAdminToken(token) {
  const value = String(token ?? '').trim();
  if (!value) return false;
  const session = adminSessions.get(value);
  if (!session) return false;
  const now = Math.floor(Date.now() / 1000);
  if (Number(session.exp) < now) {
    adminSessions.delete(value);
    return false;
  }
  return true;
}

/** Revoke an admin session token. */
export function revokeAdminToken(token) {
  const value = String(token ?? '').trim();
  if (!value) return;
  adminSessions.delete(value);
}

function extractBearerToken(req) {
  const header = req?.headers?.authorization;
  if (!header) return '';
  const value = String(header).trim();
  if (value.toLowerCase().startsWith('bearer ')) return value.slice(7).trim();
  if (!value.includes(' ') && value.length > 20) return value;
  return '';
}

function checkBasicCredentials(user, password) {
  const expectedUser = String(env.admin.user ?? 'admin').toLowerCase();
  const expectedPassword = String(env.admin.password ?? 'admin123');
  const userBuf = Buffer.from(String(user ?? ''));
  const passBuf = Buffer.from(String(password ?? ''));
  const expectedUserBuf = Buffer.from(expectedUser);
  const expectedPassBuf = Buffer.from(expectedPassword);
  const userOk = userBuf.length === expectedUserBuf.length && timingSafeEqual(userBuf, expectedUserBuf);
  const passOk = passBuf.length === expectedPassBuf.length && timingSafeEqual(passBuf, expectedPassBuf);
  return userOk && passOk;
}

/**
 * Resolve admin access. Accepts either:
 *  - HTTP Basic auth (Authorization: Basic base64(user:password))
 *  - Bearer admin session token (Authorization: Bearer <token>) or x-admin-token header
 */
export function authenticateAdmin(req) {
  const header = req?.headers?.authorization;
  if (header && String(header).toLowerCase().startsWith('basic ')) {
    const encoded = String(header).slice(6).trim();
    let decoded = '';
    try {
      decoded = Buffer.from(encoded, 'base64').toString('utf8');
    } catch {
      decoded = '';
    }
    const idx = decoded.indexOf(':');
    const user = idx >= 0 ? decoded.slice(0, idx) : '';
    const password = idx >= 0 ? decoded.slice(idx + 1) : '';
    if (checkBasicCredentials(user, password)) {
      return { ok: true, auth: { type: 'basic', email: String(user ?? '').toLowerCase(), name: 'Clinic Admin' } };
    }
    return { ok: false, status: 401, message: 'Admin authentication required.' };
  }
  const bearer = extractBearerToken(req);
  const token = bearer || String(req?.headers?.['x-admin-token'] ?? '').trim();
  if (token && verifyAdminToken(token)) {
    return { ok: true, auth: { type: 'session', email: String(env.admin.user ?? 'admin').toLowerCase(), name: 'Clinic Admin' } };
  }
  return { ok: false, status: 401, message: 'Admin authentication required.' };
}

/* ------------------------------------------------------------------ */
/* Auth endpoints                                                      */
/* ------------------------------------------------------------------ */

export async function handleAdminLogin(body) {
  const email = String(body?.username ?? body?.email ?? '').trim().toLowerCase();
  const password = String(body?.password ?? '');
  const expectedUser = String(env.admin.user ?? 'admin').toLowerCase();
  const expectedPassword = String(env.admin.password ?? 'admin123');
  const userBuf = Buffer.from(email);
  const passBuf = Buffer.from(password);
  const expectedUserBuf = Buffer.from(expectedUser);
  const expectedPassBuf = Buffer.from(expectedPassword);
  const userOk = userBuf.length === expectedUserBuf.length && timingSafeEqual(userBuf, expectedUserBuf);
  const passOk = passBuf.length === expectedPassBuf.length && timingSafeEqual(passBuf, expectedPassBuf);
  if (!userOk || !passOk) {
    return { status: 401, body: { data: { message: 'Invalid admin credentials.' } } };
  }
  const token = issueAdminToken();
  const expiresAt = Math.floor(Date.now() / 1000) + ADMIN_TOKEN_TTL_SECONDS;
  return { status: 200, body: { token, expires_at: expiresAt, admin: { email: expectedUser, name: 'Clinic Admin' } } };
}

export async function handleAdminLogout(req) {
  const token = extractBearerToken(req) || String(req?.headers?.['x-admin-token'] ?? '').trim();
  if (token) revokeAdminToken(token);
  return { status: 200, body: { data: { ok: true } } };
}

/* ------------------------------------------------------------------ */
/* Appointments                                                        */
/* ------------------------------------------------------------------ */

export async function handleAdminAppointments(args = {}) {
  const page = Math.max(1, Number(args.page) || 1);
  const perPage = Math.min(100, Math.max(1, Number(args.perPage) || 20));
  const status = String(args.status ?? '');
  const patientId = Number(args.patientId) || 0;
  const from = String(args.from ?? '');
  const to = String(args.to ?? '');

  const where = [];
  const params = [];
  if (status && STATUSES.includes(status)) {
    where.push('a.status = ?');
    params.push(status);
  }
  if (patientId) {
    where.push('a.patient_id = ?');
    params.push(patientId);
  }
  if (from && isValidDate(from)) {
    where.push('a.appointment_date >= ?');
    params.push(from);
  }
  if (to && isValidDate(to)) {
    where.push('a.appointment_date <= ?');
    params.push(to);
  }
  const whereSql = where.length ? ` WHERE ${where.join(' AND ')}` : ' WHERE 1=1';

  const countRows = await query(`SELECT COUNT(*) AS c FROM wp_ml_appointments a${whereSql}`, params);
  const total = Number(countRows[0]?.c ?? 0);
  const items = await query(
    `SELECT a.*, p.first_name AS p_first_name, p.last_name AS p_last_name, p.patient_uid AS p_uid, p.email AS p_email, p.phone AS p_phone, t.name AS t_name, t.duration AS t_duration
     FROM wp_ml_appointments a
     JOIN wp_ml_patients p ON p.id = a.patient_id
     LEFT JOIN wp_ml_treatments t ON t.id = a.treatment_id
     ${whereSql}
     ORDER BY a.appointment_date DESC, a.start_time DESC
     LIMIT ? OFFSET ?`,
    [...params, perPage, (page - 1) * perPage],
  );

  return { status: 200, body: { data: { items, total, pages: Math.max(1, Math.ceil(total / perPage)), page, perPage } } };
}

export async function handleAdminAppointmentStatus({ id, status }) {
  const result = await transitionAppointment(Number(id), String(status));
  if (result.error) {
    return { status: 400, body: { data: { message: result.error.message, code: result.error.code } } };
  }
  return { status: 200, body: { data: { appointment: result.appointment } } };
}

/* ------------------------------------------------------------------ */
/* Patients / customers                                                */
/* ------------------------------------------------------------------ */

export async function handleAdminPatients(args = {}) {
  const result = await listPatients(args);
  return { status: 200, body: { data: result } };
}

export async function handleAdminPatient(id) {
  const patient = await getPatient(Number(id));
  if (!patient) {
    return { status: 404, body: { data: { message: 'Patient not found.' } } };
  }
  const appointments = await query(
    `SELECT * FROM wp_ml_appointments WHERE patient_id = ? ORDER BY appointment_date DESC, start_time DESC LIMIT 50`,
    [Number(id)],
  );
  const prescriptions = await query(
    `SELECT * FROM wp_ml_prescriptions WHERE patient_id = ? ORDER BY id DESC LIMIT 30`,
    [Number(id)],
  );
  const invoices = await query(
    `SELECT * FROM wp_ml_invoices WHERE patient_id = ? ORDER BY invoice_date DESC, id DESC LIMIT 20`,
    [Number(id)],
  );
  return { status: 200, body: { data: { patient, appointments, prescriptions, invoices } } };
}

/* ------------------------------------------------------------------ */
/* Prescriptions                                                       */
/* ------------------------------------------------------------------ */

async function nextPrescriptionNumber() {
  const rows = await query('SELECT MAX(CAST(SUBSTRING(prescription_number, 9) AS UNSIGNED)) AS `maxValue` FROM wp_ml_prescriptions WHERE prescription_number LIKE ?', [`${PRESCRIPTION_PREFIX}%`]);
  const max = Number(rows[0]?.maxValue ?? 0);
  return `${PRESCRIPTION_PREFIX}${String(max + 1).padStart(5, '0')}`;
}

export async function handleAdminPrescriptions(args = {}) {
  const page = Math.max(1, Number(args.page) || 1);
  const perPage = Math.min(100, Math.max(1, Number(args.perPage) || 20));
  const patientId = Number(args.patientId) || 0;
  const where = ['1=1'];
  const params = [];
  if (patientId) {
    where.push('patient_id = ?');
    params.push(patientId);
  }
  const whereSql = ` WHERE ${where.join(' AND ')}`;
  const countRows = await query(`SELECT COUNT(*) AS c FROM wp_ml_prescriptions${whereSql}`, params);
  const total = Number(countRows[0]?.c ?? 0);
  const items = await query(
    `SELECT pr.*, p.first_name AS p_first_name, p.last_name AS p_last_name, p.patient_uid AS p_uid
     FROM wp_ml_prescriptions pr
     JOIN wp_ml_patients p ON p.id = pr.patient_id
     ${whereSql}
     ORDER BY pr.id DESC
     LIMIT ? OFFSET ?`,
    [...params, perPage, (page - 1) * perPage],
  );
  return { status: 200, body: { data: { items, total, pages: Math.max(1, Math.ceil(total / perPage)), page, perPage } } };
}

export async function handleAdminPrescription(id) {
  const prescriptionId = Number(id);
  const rows = await query('SELECT * FROM wp_ml_prescriptions WHERE id = ? LIMIT 1', [prescriptionId]);
  const prescription = rows[0] ?? null;
  if (!prescription) {
    return { status: 404, body: { data: { message: 'Prescription not found.' } } };
  }
  const items = await query('SELECT * FROM wp_ml_prescription_items WHERE prescription_id = ? ORDER BY sort_order ASC, id ASC', [prescriptionId]);
  const patient = await getPatient(Number(prescription.patient_id));
  const invoice = await import('./invoices.js').then((invoices) => invoices.findForPrescription(prescriptionId));
  return { status: 200, body: { data: { prescription, items, patient, invoice } } };
}

export async function handleAdminCreatePrescription(body) {
  const patientId = Number(body?.patient_id) || 0;
  const patient = await getPatient(patientId);
  if (!patient) {
    return { status: 400, body: { data: { message: 'A valid patient is required.' } } };
  }
  const appointmentId = Number(body?.appointment_id) || 0;
  if (appointmentId) {
    const appointment = await import('./appointments.js').then((appointments) => appointments.getAppointment(appointmentId));
    if (!appointment) {
      return { status: 400, body: { data: { message: 'A valid appointment is required.' } } };
    }
  }
  const status = PRESCRIPTION_STATUSES.includes(String(body?.status ?? '')) ? String(body.status) : 'final';
  const version = Math.max(1, Number(body?.version ?? 1) || 1);
  const diagnosis = String(body?.diagnosis ?? '').trim();
  const advice = String(body?.advice ?? '').trim();
  const followUpDate = String(body?.follow_up_date ?? '').trim();
  const prescriptionDate = String(body?.prescription_date ?? '').trim() || new Date().toISOString().slice(0, 10);
  const nowValue = new Date();
  const nowStamp = `${nowValue.toISOString().slice(0, 10)} ${String(nowValue.getUTCHours()).padStart(2, '0')}:${String(nowValue.getUTCMinutes()).padStart(2, '0')}:00`;

  const number = await nextPrescriptionNumber();
  const insert = await query(
    `INSERT INTO wp_ml_prescriptions (patient_id, visit_id, prescription_date, prescription_number, status, version, diagnosis, advice, follow_up_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [patientId, appointmentId || null, prescriptionDate, number, status, version, diagnosis || null, advice || null, followUpDate || null, nowStamp, nowStamp],
  );
  const prescriptionId = Number(insert.insertId);
  const items = Array.isArray(body?.items) ? body.items : [];
  for (const item of items) {
    const medicineName = String(item?.medicine_name ?? '').trim();
    if (!medicineName) continue;
    await query(
      'INSERT INTO wp_ml_prescription_items (prescription_id, medicine_name, dosage, frequency, duration, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
      [prescriptionId, medicineName, String(item?.dosage ?? ''), String(item?.frequency ?? ''), String(item?.duration ?? ''), Number(item?.sort_order ?? 0) || 0],
    );
  }
  await audit('prescription_created', 'prescription', prescriptionId, `Prescription ${number} created for patient ${patient.patient_uid}`);
  return { status: 201, body: { data: { id: prescriptionId, prescription_number: number } } };
}

export async function handleAdminUpdatePrescription({ id, status, version, diagnosis, advice, followUpDate, items }) {
  const prescriptionId = Number(id);
  const existing = await query('SELECT * FROM wp_ml_prescriptions WHERE id = ? LIMIT 1', [prescriptionId]);
  const prescription = existing[0] ?? null;
  if (!prescription) {
    return { status: 404, body: { data: { message: 'Prescription not found.' } } };
  }
  const nextStatus = PRESCRIPTION_STATUSES.includes(String(status ?? '')) ? String(status) : String(prescription.status ?? 'final');
  const nextVersion = Math.max(1, Number(version ?? prescription.version ?? 1) || 1);
  const nextDiagnosis = String(diagnosis ?? prescription.diagnosis ?? '').trim();
  const nextAdvice = String(advice ?? prescription.advice ?? '').trim();
  const nextFollowUp = String(followUpDate ?? prescription.follow_up_date ?? '').trim();

  if (Array.isArray(items)) {
    await query('DELETE FROM wp_ml_prescription_items WHERE prescription_id = ?', [prescriptionId]);
    for (const item of items) {
      const medicineName = String(item?.medicine_name ?? '').trim();
      if (!medicineName) continue;
      await query(
        'INSERT INTO wp_ml_prescription_items (prescription_id, medicine_name, dosage, frequency, duration, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
        [prescriptionId, medicineName, String(item?.dosage ?? ''), String(item?.frequency ?? ''), String(item?.duration ?? ''), Number(item?.sort_order ?? 0) || 0],
      );
    }
  }

  const update = await query(
    'UPDATE wp_ml_prescriptions SET status = ?, version = ?, diagnosis = ?, advice = ?, follow_up_date = ?, updated_at = ? WHERE id = ?',
    [nextStatus, nextVersion, nextDiagnosis || null, nextAdvice || null, nextFollowUp || null, new Date(), prescriptionId],
  );
  if (update.affectedRows) {
    await audit('prescription_updated', 'prescription', prescriptionId, `Prescription ${String(prescription.prescription_number ?? '')} updated`);
  }
  const fresh = await query('SELECT * FROM wp_ml_prescriptions WHERE id = ? LIMIT 1', [prescriptionId]);
  return { status: 200, body: { data: { id: prescriptionId, prescription: fresh[0] ?? prescription } } };
}

export async function handleAdminDeletePrescription({ id }) {
  const prescriptionId = Number(id);
  const existing = await query('SELECT * FROM wp_ml_prescriptions WHERE id = ? LIMIT 1', [prescriptionId]);
  const prescription = existing[0] ?? null;
  if (!prescription) {
    return { status: 404, body: { data: { message: 'Prescription not found.' } } };
  }
  await query('DELETE FROM wp_ml_prescription_items WHERE prescription_id = ?', [prescriptionId]);
  const update = await query('DELETE FROM wp_ml_prescriptions WHERE id = ?', [prescriptionId]);
  if (update.affectedRows) {
    await audit('prescription_deleted', 'prescription', prescriptionId, `Prescription ${String(prescription.prescription_number ?? '')} deleted`);
  }
  return { status: 200, body: { data: { id: prescriptionId } } };
}

/* ------------------------------------------------------------------ */
/* Invoices & payments                                                 */
/* ------------------------------------------------------------------ */

export async function handleAdminInvoices(args = {}) {
  const result = await listInvoices(args);
  return { status: 200, body: { data: result } };
}

export async function handleAdminInvoice(id) {
  const invoice = await getInvoice(Number(id));
  if (!invoice) {
    return { status: 404, body: { data: { message: 'Invoice not found.' } } };
  }
  const items = await itemsForInvoice(Number(id));
  const patient = await getPatient(Number(invoice.patient_id));
  return { status: 200, body: { data: { invoice, items, patient } } };
}

export async function handleAdminInvoicePayment({ id, amount, method }) {
  const invoice = await getInvoice(Number(id));
  if (!invoice) {
    return { status: 404, body: { data: { message: 'Invoice not found.' } } };
  }
  const amountValue = Number(amount ?? invoice.balance_amount ?? 0) || 0;
  const nowValue = new Date();
  const insert = await query(
    `INSERT INTO wp_ml_payments (invoice_id, patient_id, amount, payment_method, gateway, gateway_order_id, payment_status, payment_date, created_at) VALUES (?, ?, ?, ?, 'manual', NULL, 'completed', ?, ?)`,
    [Number(invoice.id), Number(invoice.patient_id), Math.round(amountValue * 100) / 100, String(method ?? 'cash'), nowValue, nowValue],
  );
  const paymentId = Number(insert.insertId);
  const recalculated = await recalc(Number(invoice.id));
  await audit('payment_completed_manual', 'payment', paymentId, `Manual payment recorded for invoice ${String(invoice.invoice_number ?? '')}`);
  return { status: 200, body: { data: { invoice: recalculated, payment: { id: paymentId } } } };
}

/* ------------------------------------------------------------------ */
/* Inventory / medicines                                               */
/* ------------------------------------------------------------------ */

export async function handleAdminInventory(args = {}) {
  const result = await listInventoryItems(args);
  return { status: 200, body: { data: result } };
}

export async function handleAdminInventoryItem(id) {
  const result = await getInventoryItem(id);
  if (!result) return { status: 404, body: { data: { message: 'Inventory item not found.' } } };
  return { status: 200, body: { data: result } };
}

export async function handleAdminCreateInventoryItem(body) {
  return createInventoryItem(body);
}

export async function handleAdminUpdateInventoryItem({ id, ...body }) {
  return updateInventoryItem(id, body);
}

export async function handleAdminAdjustInventory({ id, change_quantity, reason }) {
  return adjustInventoryStock(id, { change_quantity, reason });
}
