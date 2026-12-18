const DAY_NAMES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

const DEFAULTS = {
  clinic: { clinic_name: 'Ma Lumière Clinic', address: '', phone: '', email: '', website: '', logo_id: 0 },
  doctor: { doctor_name: '', designation: '', registration_no: '', signature_id: 0 },
  appointments: {
    appointment_duration: 30,
    opening_time: '12:00',
    closing_time: '21:00',
    working_days: ['tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
    booking_buffer: 15,
    days: {
      mon: { enabled: 0, open: '12:00', close: '21:00' },
      tue: { enabled: 1, open: '12:00', close: '21:00' },
      wed: { enabled: 1, open: '12:00', close: '21:00' },
      thu: { enabled: 1, open: '12:00', close: '21:00' },
      fri: { enabled: 1, open: '12:00', close: '21:00' },
      sat: { enabled: 1, open: '12:00', close: '21:00' },
      sun: { enabled: 1, open: '12:00', close: '17:00' },
    },
    max_advance_days: 30,
    default_doctor: 0,
    break_start: '',
    break_end: '',
  },
  email: { sender_name: '', sender_email: '', appointment_reminders: 1, followup_reminders: 1, invoice_emails: 1 },
  billing: {
    currency: 'INR',
    tax_enabled: 0,
    tax_percent: 0,
    invoice_prefix: 'ML-INV-',
    consultation_fee: 0,
    prescription_fee: 0,
    razorpay: { mode: 'off', key_id: '', key_secret: '' },
  },
  privacy: { delete_on_uninstall: 0 },
  portal: { page_id: 0 },
};

export function deepMerge(base, override) {
  const out = { ...base };
  for (const key of Object.keys(override ?? {})) {
    const baseValue = base[key];
    const overrideValue = override[key];
    const bothObjects =
      overrideValue && typeof overrideValue === 'object' && !Array.isArray(overrideValue) &&
      baseValue && typeof baseValue === 'object' && !Array.isArray(baseValue);
    out[key] = bothObjects ? deepMerge(baseValue, overrideValue) : overrideValue;
  }
  return out;
}

export function getSetting(settings, dottedPath, defaultValue) {
  const keys = String(dottedPath).split('.');
  let value = settings;
  for (const key of keys) {
    if (value === null || typeof value !== 'object') return defaultValue;
    value = value[key];
  }
  if (value === undefined || value === null) return defaultValue;
  return value;
}

export function hours(settings) {
  const appointments = settings.appointments ?? {};
  if (appointments.days) return appointments.days;
  const open = String(appointments.opening_time ?? DEFAULTS.appointments.opening_time);
  const close = String(appointments.closing_time ?? DEFAULTS.appointments.closing_time);
  const days = Array.isArray(appointments.working_days) ? appointments.working_days : DEFAULTS.appointments.working_days;
  const hoursByDay = {};
  for (const dow of DAY_NAMES) {
    const enabled = days.includes(dow);
    const defaultDay = DEFAULTS.appointments.days[dow];
    hoursByDay[dow] = {
      enabled,
      open: enabled ? open : (defaultDay?.open ?? open),
      close: enabled ? close : (defaultDay?.close ?? close),
    };
  }
  return hoursByDay;
}

export function getDayHours(settings, date) {
  const dayHours = hours(settings);
  const dow = DAY_NAMES[new Date(`${date}T00:00:00Z`).getUTCDay()];
  const entry = dayHours[dow];
  if (!entry || !entry.enabled) return null;
  const open = String(entry.open ?? '');
  const close = String(entry.close ?? '');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(open) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(close) || open >= close) {
    return null;
  }
  return { day: dow, open, close };
}

export function defaultSettings() {
  return structuredClone(DEFAULTS);
}

export function clinicNow(gmtOffsetSeconds) {
  const shifted = new Date(Date.now() + (Number(gmtOffsetSeconds ?? 0)) * 1000);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  const hours = String(shifted.getUTCHours()).padStart(2, '0');
  const minutes = String(shifted.getUTCMinutes()).padStart(2, '0');
  const seconds = String(shifted.getUTCSeconds()).padStart(2, '0');
  const date = `${year}-${month}-${day}`;
  return { value: `${date} ${hours}:${minutes}:${seconds}`, date, time: `${hours}:${minutes}:${seconds}` };
}

export { DAY_NAMES, DEFAULTS };
