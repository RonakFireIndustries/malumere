import { one, query } from '../db.js';
import { getSetting, clinicNow, loadSettings } from './settings.js';
import { isValidDate, isValidTime, minuteOfDay, timePlus } from '../util.js';
import { audit } from './patients.js';

export const STATUSES = ['pending', 'confirmed', 'checked_in', 'completed', 'cancelled', 'rescheduled', 'no_show'];
export const BLOCKING_STATUSES = ['pending', 'confirmed', 'checked_in'];
export const APPOINTMENT_TYPES = ['new_consultation', 'follow_up', 'treatment_session', 'procedure', 'other'];
export const SOURCES = ['website', 'admin', 'reception', 'doctor', 'other'];
export const CANCELLATION_REASONS = ['patient_request', 'clinic', 'reschedule', 'no_show', 'other'];

export async function defaultDuration(settings) {
  const value = Number(getSetting(settings, 'appointments.appointment_duration', 30)) || 30;
  return Math.max(5, Math.min(240, value));
}

export async function effectiveDuration(settings, treatmentId) {
  const fallback = await defaultDuration(settings);
  if (!treatmentId) return fallback;
  const treatment = await one('SELECT duration FROM wp_ml_treatments WHERE id = ?', [Number(treatmentId) || 0]);
  const duration = treatment ? Number(String(treatment.duration)) : 0;
  return duration > 0 ? duration : fallback;
}

export async function resolveDoctor(settings, doctorId) {
  const id = Number(doctorId) || 0;
  if (id) return id;
  const fallback = Number(getSetting(settings, 'appointments.default_doctor', 0)) || 0;
  return fallback;
}

export async function buffer(settings) {
  const value = Number(getSetting(settings, 'appointments.booking_buffer', 15)) || 15;
  return Math.max(0, Math.min(120, value));
}

export async function slotIsTaken(date, start, end, doctor, excludeId = 0) {
  const blocks = BLOCKING_STATUSES;
  const placeholders = blocks.map(() => '?').join(',');
  let sql = `SELECT COUNT(*) AS c FROM wp_ml_appointments WHERE appointment_date = ? AND status IN (${placeholders}) AND start_time < ? AND (end_time IS NULL OR end_time > ?)`;
  const params = [date, ...blocks, end, start];
  if (doctor) {
    sql += ' AND doctor_user_id = ?';
    params.push(doctor);
  }
  if (excludeId) {
    sql += ' AND id <> ?';
    params.push(excludeId);
  }
  const rows = await query(sql, params);
  return Number(rows[0]?.c ?? 0) > 0;
}

export async function getAppointment(id) {
  const rows = await query('SELECT * FROM wp_ml_appointments WHERE id = ? LIMIT 1', [Number(id) || 0]);
  return rows[0] ?? null;
}

export async function getByIdempotency(key) {
  const cleanKey = String(key ?? '').slice(0, 64);
  if (!cleanKey) return null;
  const rows = await query('SELECT * FROM wp_ml_appointments WHERE idempotency_key = ? LIMIT 1', [cleanKey]);
  return rows[0] ?? null;
}

export async function upcomingForPatient(patientId) {
  const rows = await query(
    `SELECT * FROM wp_ml_appointments WHERE patient_id = ? AND status IN ('pending','confirmed') AND appointment_date >= ? ORDER BY appointment_date ASC, start_time ASC LIMIT 1`,
    [Number(patientId) || 0, clinicNow().date],
  );
  return rows[0] ?? null;
}

export async function nextReference() {
  const rows = await query('SELECT MAX(CAST(SUBSTRING(booking_reference, 8) AS UNSIGNED)) AS `maxValue` FROM wp_ml_appointments');
  const max = Number(rows[0]?.maxValue ?? 0);
  return `ML-APT-${String(max + 1).padStart(6, '0')}`;
}

export async function createAppointment(input) {
  const clean = {
    patient_id: Number(input.patient_id) || 0,
    doctor_user_id: input.doctor_user_id ? Number(input.doctor_user_id) : null,
    treatment_id: input.treatment_id ? Number(input.treatment_id) : null,
    appointment_date: String(input.appointment_date ?? ''),
    start_time: String(input.start_time ?? ''),
    status: String(input.status ?? 'pending'),
    appointment_type: String(input.appointment_type ?? 'new_consultation'),
    notes: input.notes ? String(input.notes) : null,
    source: String(input.source ?? 'website'),
    patient_message: input.patient_message ? String(input.patient_message) : null,
    confirmation_sent: input.confirmation_sent ? 1 : 0,
    idempotency_key: input.idempotency_key ? String(input.idempotency_key).slice(0, 64) : null,
  };

  const errors = {};
  if (!isValidDate(clean.appointment_date)) {
    errors.appointment_date = 'Please choose a valid appointment date.';
  }
  if (clean.start_time && !isValidTime(clean.start_time)) {
    errors.start_time = 'Please choose a valid start time.';
  }
  if (clean.status && !STATUSES.includes(clean.status)) errors.status = 'Please choose a valid appointment status.';
  if (clean.appointment_type && !APPOINTMENT_TYPES.includes(clean.appointment_type)) errors.appointment_type = 'Please choose a valid appointment type.';
  if (clean.source && !SOURCES.includes(clean.source)) errors.source = 'Please choose a valid booking source.';
  if (Object.keys(errors).length) {
    return { error: { code: 'ml_appointment_invalid', message: 'Appointment data is invalid.', errors } };
  }

  const patient = await one('SELECT id FROM wp_ml_patients WHERE id = ?', [clean.patient_id]);
  if (!patient) {
    return { error: { code: 'ml_appointment_patient', message: 'A valid patient is required.' } };
  }

  // Honor a caller-supplied end_time (server already computed it) to avoid drift.
  const suppliedEnd = isValidTime(String(input.end_time ?? '')) ? String(input.end_time) : '';
  let endTime = suppliedEnd;
  if (!endTime) {
    const settings = await loadSettings();
    const duration = await effectiveDuration(settings, clean.treatment_id);
    endTime = timePlus(clean.start_time, duration);
  }
  const nowValue = clinicNow().value;

  const insert = await query(
    `INSERT INTO wp_ml_appointments (patient_id, doctor_user_id, treatment_id, appointment_date, start_time, end_time, status, appointment_type, notes, source, booking_reference, patient_message, confirmation_sent, idempotency_key, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      clean.patient_id,
      clean.doctor_user_id,
      clean.treatment_id,
      clean.appointment_date,
      clean.start_time,
      endTime,
      clean.status,
      clean.appointment_type,
      clean.notes,
      clean.source,
      await nextReference(),
      clean.patient_message,
      clean.confirmation_sent,
      clean.idempotency_key,
      nowValue,
      nowValue,
    ],
  );
  const id = insert.insertId;
  const reference = await getReference(id);
  await audit('appointment_created', 'appointment', id, `Appointment ${reference} booked`);
  return { id, booking_reference: reference };
}

async function getReference(id) {
  const rows = await query('SELECT booking_reference FROM wp_ml_appointments WHERE id = ?', [Number(id) || 0]);
  return rows[0]?.booking_reference ?? '';
}

export async function transition(id, status) {
  const existing = await getAppointment(id);
  if (!existing) {
    return { error: { code: 'ml_appointment_not_found', message: 'Appointment not found.' } };
  }
  const allowedMap = {
    checked_in: ['pending', 'confirmed'],
    completed: ['pending', 'confirmed', 'checked_in'],
    no_show: ['pending', 'confirmed', 'checked_in'],
    cancelled: ['pending', 'confirmed', 'checked_in'],
    rescheduled: ['pending', 'confirmed', 'checked_in'],
  };
  const current = String(existing.status ?? 'pending');
  const target = String(status);
  if (['completed', 'cancelled', 'rescheduled', 'no_show'].includes(current)) {
    return { error: { code: 'ml_appointment_terminal', message: 'This appointment is already finished.' } };
  }
  const allowed = allowedMap[target];
  if (allowed && !allowed.includes(current)) {
    return { error: { code: 'ml_appointment_transition', message: `Cannot change an appointment from ${current} to ${target}.` } };
  }
  const update = await query('UPDATE wp_ml_appointments SET status = ?, updated_at = ? WHERE id = ?', [target, clinicNow().value, Number(id)]);
  const fresh = await getAppointment(id);
  return { appointment: fresh, affectedRows: update.affectedRows };
}

export async function cancel(id, reason = 'patient_request') {
  return transition(id, 'cancelled');
}
