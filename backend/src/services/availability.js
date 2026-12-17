import { one, query } from '../db.js';
import { ML } from '../env.js';
import { getSetting, getDayHours, clinicNow, DAY_NAMES } from '../settings.js';
import { isValidDate, isValidTime, minuteOfDay, toHM } from '../util.js';
import * as appointments from './appointments.js';

export async function maxAdvanceDays(settings) {
  const value = Number(getSetting(settings, 'appointments.max_advance_days', 30)) || 30;
  return Math.max(1, Math.min(365, value));
}

export async function buffer(settings) {
  const value = Number(getSetting(settings, 'appointments.booking_buffer', 15)) || 15;
  return Math.max(0, Math.min(120, value));
}

export async function hoursFor(settings, date) {
  if (!isValidDate(date)) return null;
  const dayHours = getDayHours(settings, date);
  if (!dayHours) return null;
  const open = String(dayHours.open ?? '');
  const close = String(dayHours.close ?? '');
  if (!isValidTime(open) || !isValidTime(close) || open >= close) return null;
  return { day: dayHours.day, open, close };
}

export async function isAllDayBlocked(date) {
  const rows = await query('SELECT COUNT(*) AS c FROM wp_ml_clinic_blocked_dates WHERE blocked_date = ? AND all_day = 1', [date]);
  return Number(rows[0]?.c ?? 0) > 0;
}

async function blockedDateSet(fromDate, toDate) {
  const rows = await query(
    'SELECT blocked_date FROM wp_ml_clinic_blocked_dates WHERE all_day = 1 AND blocked_date >= ? AND blocked_date <= ?',
    [fromDate, toDate],
  );
  const out = new Set();
  for (const row of rows) {
    const value = String(row.blocked_date ?? '').slice(0, 10);
    if (value) out.add(value);
  }
  return out;
}

export async function effectiveDuration(settings, treatmentId) {
  const fallback = Math.max(5, Math.min(240, Number(getSetting(settings, 'appointments.appointment_duration', 30)) || 30));
  if (!treatmentId) return fallback;
  const treatment = await one('SELECT duration FROM wp_ml_treatments WHERE id = ?', [Number(treatmentId) || 0]);
  const duration = treatment ? Number(String(treatment.duration)) : 0;
  return duration > 0 ? duration : fallback;
}

export async function busyMinutes(date, doctor, treatmentBuffer) {
  const rows = await busyRowsForRange(date, date, doctor);
  return rowsToBusyRanges(rows.filter((row) => String(row.appointment_date ?? '').slice(0, 10) === date), treatmentBuffer);
}

async function busyRowsForRange(fromDate, toDate, doctor) {
  const blocks = appointments.BLOCKING_STATUSES;
  const placeholders = blocks.map(() => '?').join(',');
  let sql = `SELECT appointment_date, start_time, end_time FROM wp_ml_appointments WHERE appointment_date >= ? AND appointment_date <= ? AND status IN (${placeholders})`;
  const params = [fromDate, toDate, ...blocks];
  if (doctor) {
    sql += ' AND doctor_user_id = ?';
    params.push(doctor);
  }
  return query(sql, params);
}

function rowsToBusyRanges(rows, treatmentBuffer) {
  const ranges = [];
  for (const row of rows) {
    const start = minuteOfDay(row.start_time);
    const rawEnd = row.end_time ? minuteOfDay(row.end_time) : start;
    const end = rawEnd > start ? rawEnd : start;
    // Block buffer on both sides so appointments don't butt up against each other.
    ranges.push({ start: Math.max(0, start - treatmentBuffer), end: end + treatmentBuffer });
  }
  return ranges;
}

function mergeRanges(ranges) {
  if (!ranges || !ranges.length) return [];
  const sorted = [...ranges].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged = [];
  for (const range of sorted) {
    const last = merged[merged.length - 1];
    if (last && range.start <= last.end) {
      last.end = Math.max(last.end, range.end);
    } else {
      merged.push({ start: range.start, end: range.end });
    }
  }
  return merged;
}

function overlaps(start, end, busy) {
  for (const range of busy) {
    if (range.end <= start) continue;
    if (range.start >= end) break; // merged+sorted: no later range can overlap
    return true;
  }
  return false;
}

function computeSlots(settings, date, dayHours, effectiveDurationValue, treatmentBuffer, busyRows, nowValue) {
  const open = minuteOfDay(dayHours.open);
  const close = minuteOfDay(dayHours.close);
  const appointmentDuration = Number(getSetting(settings, 'appointments.appointment_duration', 30)) || 30;

  const busy = rowsToBusyRanges(busyRows, treatmentBuffer);
  busy.push({ start: -1, end: open });

  const breakStart = String(getSetting(settings, 'appointments.break_start', '') ?? '');
  const breakEnd = String(getSetting(settings, 'appointments.break_end', '') ?? '');
  if (isValidTime(breakStart) && isValidTime(breakEnd) && breakStart < breakEnd) {
    busy.push({ start: minuteOfDay(breakStart), end: minuteOfDay(breakEnd) });
  }

  if (date === nowValue.date) {
    busy.push({ start: -1, end: minuteOfDay(nowValue.time) });
  }

  const free = mergeRanges(busy);
  // Use a 15-minute step (or smaller if duration is smaller) so patients see more options.
  const step = Math.max(5, Math.min(15, appointmentDuration, effectiveDurationValue));

  const slots = [];
  for (let start = open; start + effectiveDurationValue <= close; start += step) {
    const end = start + effectiveDurationValue;
    if (overlaps(start, end, free)) continue;
    slots.push({ time: toHM(start), end: toHM(end), duration: effectiveDurationValue });
  }
  return slots;
}

export async function slotsFor(settings, date, treatmentId, doctorId) {
  if (!isValidDate(date)) return [];
  if (await isAllDayBlocked(date)) return [];
  const dayHours = await hoursFor(settings, date);
  if (!dayHours) return [];

  const effectiveDurationValue = await effectiveDuration(settings, treatmentId);
  const treatmentBuffer = await buffer(settings);
  const doctor = await appointments.resolveDoctor(settings, doctorId);
  const rows = await busyRowsForRange(date, date, doctor);
  const nowValue = clinicNow(ML.gmtOffsetSeconds);

  return computeSlots(settings, date, dayHours, effectiveDurationValue, treatmentBuffer, rows, nowValue);
}

export async function openDays(settings, treatmentId = 0, doctorId = 0) {
  const today = clinicNow(ML.gmtOffsetSeconds).date;
  const horizon = await maxAdvanceDays(settings);
  const endDateObj = new Date(`${today}T00:00:00Z`);
  endDateObj.setUTCDate(endDateObj.getUTCDate() + Math.max(0, horizon - 1));
  const endDate = endDateObj.toISOString().slice(0, 10);

  const doctor = await appointments.resolveDoctor(settings, doctorId);
  const [blocked, busyRows, effectiveDurationValue, treatmentBuffer] = await Promise.all([
    blockedDateSet(today, endDate),
    busyRowsForRange(today, endDate, doctor),
    effectiveDuration(settings, treatmentId),
    buffer(settings),
  ]);

  const nowValue = clinicNow(ML.gmtOffsetSeconds);
  const busyByDate = new Map();
  for (const row of busyRows) {
    const key = String(row.appointment_date ?? '').slice(0, 10);
    if (!key) continue;
    const list = busyByDate.get(key);
    if (list) list.push(row);
    else busyByDate.set(key, [row]);
  }

  const days = [];
  for (let offset = 0; offset < horizon; offset += 1) {
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + offset);
    const dateStr = date.toISOString().slice(0, 10);
    if (blocked.has(dateStr)) continue;
    const dayHours = await hoursFor(settings, dateStr);
    if (!dayHours) continue;
    const slots = computeSlots(settings, dateStr, dayHours, effectiveDurationValue, treatmentBuffer, busyByDate.get(dateStr) ?? [], nowValue);
    if (slots.length) {
      days.push({ date: dateStr, open: dayHours.open, close: dayHours.close });
    }
  }
  return days;
}
