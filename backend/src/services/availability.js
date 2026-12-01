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

export async function effectiveDuration(settings, treatmentId) {
  const fallback = Math.max(5, Math.min(240, Number(getSetting(settings, 'appointments.appointment_duration', 30)) || 30));
  if (!treatmentId) return fallback;
  const treatment = await one('SELECT duration FROM wp_ml_treatments WHERE id = ?', [Number(treatmentId) || 0]);
  const duration = treatment ? Number(String(treatment.duration)) : 0;
  return duration > 0 ? duration : fallback;
}

export async function busyMinutes(date, doctor, treatmentBuffer) {
  const blocks = appointments.BLOCKING_STATUSES;
  const placeholders = blocks.map(() => '?').join(',');
  let sql = `SELECT start_time, end_time FROM wp_ml_appointments WHERE appointment_date = ? AND status IN (${placeholders})`;
  const params = [date, ...blocks];
  if (doctor) {
    sql += ' AND doctor_user_id = ?';
    params.push(doctor);
  }
  const rows = await query(sql, params);
  const ranges = [];
  for (const row of rows) {
    const start = minuteOfDay(row.start_time);
    const end = row.end_time ? minuteOfDay(row.end_time) : start;
    ranges.push({ start: start - treatmentBuffer, end });
  }
  return ranges;
}

function mergeRanges(ranges) {
  if (!ranges || !ranges.length) return [];
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  const merged = [];
  for (const range of sorted) {
    const last = merged[merged.length - 1];
    if (last && range.start <= last.end) {
      last.end = Math.max(last.end, range.end);
    } else {
      merged.push({ ...range });
    }
  }
  return merged;
}

function overlaps(start, end, busy) {
  for (const range of busy) {
    if (range.end <= start) continue;
    if (range.start > start) return true;
    if (end > range.end) return true;
  }
  return false;
}

export async function slotsFor(settings, date, treatmentId, doctorId) {
  if (!isValidDate(date)) return [];
  if (await isAllDayBlocked(date)) return [];
  const dayHours = await hoursFor(settings, date);
  if (!dayHours) return [];

  const open = minuteOfDay(dayHours.open);
  const close = minuteOfDay(dayHours.close);
  const appointmentDuration = Number(getSetting(settings, 'appointments.appointment_duration', 30)) || 30;
  const effectiveDurationValue = await effectiveDuration(settings, treatmentId);
  const treatmentBuffer = await buffer(settings);
  const doctor = await appointments.resolveDoctor(settings, doctorId);

  const busy = await busyMinutes(date, doctor, treatmentBuffer);
  busy.push({ start: -1, end: open });

  const breakStart = String(getSetting(settings, 'appointments.break_start', '') ?? '');
  const breakEnd = String(getSetting(settings, 'appointments.break_end', '') ?? '');
  if (isValidTime(breakStart) && isValidTime(breakEnd) && breakStart < breakEnd) {
    busy.push({ start: minuteOfDay(breakStart), end: minuteOfDay(breakEnd) });
  }

  const todayNow = clinicNow(ML.gmtOffsetSeconds);
  if (date === todayNow.date) {
    busy.push({ start: -1, end: minuteOfDay(todayNow.time) });
  }

  const free = mergeRanges(busy);
  const step = Math.max(5, appointmentDuration);

  const slots = [];
  for (let start = open; start + effectiveDurationValue <= close; start += step) {
    const end = start + effectiveDurationValue;
    if (overlaps(start, end, free)) continue;
    slots.push({ time: toHM(start), end: toHM(end), duration: effectiveDurationValue });
  }
  return slots;
}

export async function openDays(settings, treatmentId = 0, doctorId = 0) {
  const days = [];
  const today = clinicNow(ML.gmtOffsetSeconds).date;
  const horizon = await maxAdvanceDays(settings);
  for (let offset = 0; offset < horizon; offset += 1) {
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + offset);
    const dateStr = date.toISOString().slice(0, 10);
    if (await isAllDayBlocked(dateStr)) continue;
    const dayHours = await hoursFor(settings, dateStr);
    if (!dayHours) continue;
    const slots = await slotsFor(settings, dateStr, treatmentId, doctorId);
    if (slots.length) {
      days.push({ date: dateStr, open: dayHours.open, close: dayHours.close });
    }
  }
  return days;
}
