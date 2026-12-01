import { one, query } from '../db.js';
import phpUnserialize from '../phpSerialize.js';
import { DEFAULTS, deepMerge, getSetting, getDayHours, clinicNow, DAY_NAMES } from '../settings.js';
import { htmlDecode } from '../util.js';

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
  merged.appointments = merged.appointments ?? DEFAULTS.appointments;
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
