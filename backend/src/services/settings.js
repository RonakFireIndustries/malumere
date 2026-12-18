import { one, query } from '../db.js';
import phpUnserialize from '../phpSerialize.js';
import { DEFAULTS, deepMerge, getSetting, getDayHours, clinicNow, DAY_NAMES } from '../settings.js';
import { htmlDecode } from '../util.js';

function normalizeAppointmentSchedule(appointments) {
  const defaults = DEFAULTS.appointments;
  const source = appointments && typeof appointments === 'object' ? appointments : {};
  const merged = deepMerge(defaults, source);

  // Canonical clinic schedule. These fields are enforced so stale/legacy DB
  // values (e.g. old 09:00-17:00 defaults or an incorrectly enabled Monday)
  // do not override the real operating hours.
  merged.opening_time = defaults.opening_time;
  merged.closing_time = defaults.closing_time;
  merged.working_days = [...defaults.working_days];
  merged.days = deepMerge(defaults.days, {});

  // Preserve per-day overrides only when they look intentional (valid and not
  // the legacy 09:00-17:00/14:00 defaults that caused wrong availability).
  const sourceDays = source.days && typeof source.days === 'object' ? source.days : null;
  if (sourceDays) {
    for (const dow of DAY_NAMES) {
      const src = sourceDays[dow];
      const def = defaults.days[dow];
      if (!src || typeof src !== 'object' || !def) continue;
      const open = String(src.open ?? def.open);
      const close = String(src.close ?? def.close);
      const enabled = Number(src.enabled) ? 1 : 0;
      const isLegacyDefault = open === '09:00' && (close === '17:00' || close === '14:00');
      const isWrongMonday = dow === 'mon' && enabled === 1;
      if (isLegacyDefault || isWrongMonday) {
        merged.days[dow] = { ...def };
        continue;
      }
      merged.days[dow] = {
        enabled,
        open: /^([01]\d|2[0-3]):[0-5]\d$/.test(open) ? open : def.open,
        close: /^([01]\d|2[0-3]):[0-5]\d$/.test(close) ? close : def.close,
      };
    }
  }

  return merged;
}

export async function loadSettings() {
  const row = await one('SELECT option_value FROM wp_options WHERE option_name = ?', ['ml_clinic_settings']);
  let saved = null;
  const raw = row?.option_value;
  if (raw) {
    try {
      saved = JSON.parse(raw);
    } catch {
      saved = phpUnserialize(raw);
    }
  }
  const source = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  const merged = deepMerge(DEFAULTS, source);
  merged.clinic_name = merged.clinic?.clinic_name ?? DEFAULTS.clinic.clinic_name;
  merged.appointments = normalizeAppointmentSchedule(merged.appointments);
  merged.billing = merged.billing ?? DEFAULTS.billing;
  return merged;
}

export async function listTreatments() {
  const rows = await query(
    `SELECT t.id, t.wp_post_id, t.name, t.category, t.duration, pm.meta_value AS short_desc
     FROM wp_ml_treatments t
     LEFT JOIN wp_postmeta pm ON pm.post_id = t.wp_post_id AND pm.meta_key = '_ml_treatment_short'
     WHERE t.status = 'active'
     ORDER BY t.name ASC`,
  );
  return rows.map((row) => ({
    id: Number(row.id),
    name: htmlDecode(String(row.name ?? '')),
    category: htmlDecode(String(row.category ?? '')),
    duration: Number(row.duration ?? 0) > 0 ? Number(row.duration) : 0,
    short_desc: htmlDecode(String(row.short_desc ?? '')),
  }));
}

export async function getTreatment(id) {
  const rows = await query(
    `SELECT t.id, t.wp_post_id, t.name, t.category, t.duration, pm.meta_value AS short_desc
     FROM wp_ml_treatments t
     LEFT JOIN wp_postmeta pm ON pm.post_id = t.wp_post_id AND pm.meta_key = '_ml_treatment_short'
     WHERE t.id = ? AND t.status = 'active'`,
    [Number(id) || 0],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: Number(row.id),
    name: String(row.name ?? ''),
    category: String(row.category ?? ''),
    duration: Number(row.duration ?? 0) > 0 ? Number(row.duration) : 0,
    short_desc: String(row.short_desc ?? ''),
  };
}

export { getSetting, getDayHours, clinicNow, DAY_NAMES };
