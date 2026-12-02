import { one, query, run } from '../db.js';

export async function getPatient(id) {
  const rows = await query('SELECT * FROM wp_ml_patients WHERE id = ? LIMIT 1', [Number(id) || 0]);
  return rows[0] ?? null;
}

export async function findByContact(email, phone) {
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const cleanPhone = String(phone ?? '').trim();
  const conditions = [];
  const params = [];
  if (cleanEmail) {
    conditions.push('email = ?');
    params.push(cleanEmail);
  }
  if (cleanPhone) {
    conditions.push('phone = ?');
    params.push(cleanPhone);
  }
  if (!conditions.length) return null;
  const rows = await query(
    `SELECT * FROM wp_ml_patients WHERE (${conditions.join(' OR ')}) LIMIT 1`,
    params,
  );
  const row = rows[0] ?? null;
  if (!row) return null;
  if (String(row.status) !== 'active') return null;
  return row;
}

export async function createPatient(input) {
  const firstName = String(input.first_name ?? '').trim().slice(0, 100);
  const lastName = String(input.last_name ?? '').trim().slice(0, 100);
  const email = String(input.email ?? '').trim().toLowerCase().slice(0, 191);
  const phone = String(input.phone ?? '').trim().slice(0, 20);
  const dateOfBirth = String(input.date_of_birth ?? '').trim();
  const gender = String(input.gender ?? '').trim();

  const errors = [];
  if (!firstName) errors.push('first_name');
  if (!lastName) errors.push('last_name');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('email');
  if (dateOfBirth && !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) errors.push('date_of_birth');
  if (gender && !['male', 'female', 'other'].includes(gender)) errors.push('gender');

  const now = new Date();
  const nowValue = `${now.toISOString().slice(0, 10)} ${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')}:00`;
  const today = nowValue.slice(0, 10);

  const insert = await query(
    `INSERT INTO wp_ml_patients (patient_uid, first_name, last_name, date_of_birth, gender, phone, email, registration_date, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
    [
      await nextUid(),
      firstName,
      lastName,
      dateOfBirth || null,
      gender || null,
      phone || null,
      email || null,
      today,
      nowValue,
      nowValue,
    ],
  );
  const id = insert.insertId;
  const rows = await query('SELECT * FROM wp_ml_patients WHERE id = ?', [id]);
  const patient = rows[0];
  if (errors.length) {
    return { error: { code: 'ml_booking_patient', message: 'Please check the patient details.', errors } };
  }
  return { id, patient };
}

export async function nextUid() {
  const rows = await query('SELECT MAX(CAST(SUBSTRING(patient_uid, 8) AS UNSIGNED)) AS `maxValue` FROM wp_ml_patients');
  const max = Number(rows[0]?.maxValue ?? 0);
  return `ML-PT-${String(max + 1).padStart(6, '0')}`;
}

export async function listPatients(args = {}) {
  const page = Math.max(1, Number(args.page) || 1);
  const perPage = Math.min(100, Math.max(1, Number(args.perPage) || 20));
  const status = String(args.status ?? '');
  const search = String(args.search ?? '');
  const where = [];
  const params = [];
  if (status) {
    where.push('status = ?');
    params.push(status);
  }
  if (search) {
    where.push('(first_name LIKE ? OR last_name LIKE ? OR patient_uid LIKE ? OR phone LIKE ? OR email LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like, like);
  }
  const whereSql = where.length ? ` WHERE ${where.join(' AND ')}` : '';
  const countRows = await query(`SELECT COUNT(*) AS c FROM wp_ml_patients${whereSql}`, params);
  const total = Number(countRows[0]?.c ?? 0);
  const items = await query(
    `SELECT * FROM wp_ml_patients${whereSql} ORDER BY last_name ASC, first_name ASC LIMIT ? OFFSET ?`,
    [...params, perPage, (page - 1) * perPage],
  );
  return { items, total, pages: Math.max(1, Math.ceil(total / perPage)), page, perPage };
}

export async function audit(action, entityType, entityId, description) {
  try {
    await run(
      'INSERT INTO wp_ml_audit_logs (user_id, action, entity_type, entity_id, description, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [0, action, entityType, entityId, description, new Date()],
    );
  } catch {
    /* audit is best-effort */
  }
}

export async function runQuery(sql, params) {
  return run(sql, params);
}
