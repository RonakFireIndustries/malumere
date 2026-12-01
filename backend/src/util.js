export function sanitizeText(value, maxLength = 5000) {
  if (value === null || value === undefined) return '';
  const str = String(value).trim().replace(/\s+/g, ' ');
  return str.slice(0, maxLength);
}

export function sanitizeTextarea(value, maxLength = 5000) {
  if (value === null || value === undefined) return '';
  const str = String(value).trim();
  return str.slice(0, maxLength);
}

export function sanitizeEmail(value) {
  if (value === null || value === undefined) return '';
  const str = String(value).trim().slice(0, 191);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str)) return '';
  return str;
}

export function sanitizeKey(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim().slice(0, 50).toLowerCase();
}

export function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ''))) return false;
  const [y, m, d] = String(value).split('-').map((part) => parseInt(part, 10));
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export function isValidTime(value) {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(String(value ?? ''));
}

export function minuteOfDay(time) {
  const [h, m] = String(time ?? '00:00').split(':').map((part) => parseInt(part, 10));
  return (h || 0) * 60 + (m || 0);
}

export function timePlus(time, mins) {
  const base = minuteOfDay(time);
  const next = base + Math.max(0, Number(mins) || 0);
  return `${String(Math.floor(next / 60)).padStart(2, '0')}:${String(next % 60).padStart(2, '0')}`;
}

export function toHM(mins) {
  const value = Math.max(0, Math.floor(mins));
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
}

export function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

const CURRENCY_SYMBOLS = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };

export function mlMoney(amount, currency = 'INR') {
  const symbols = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };
  const symbol = Object.prototype.hasOwnProperty.call(symbols, String(currency).toUpperCase())
    ? symbols[String(currency).toUpperCase()]
    : `${String(currency).toUpperCase()} `;
  return `${symbol}${Number(amount || 0).toFixed(2)}`;
}

export function mlDate(date, format = 'd M Y') {
  if (!date) return '';
  const stamp = new Date(`${String(date).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(stamp.getTime())) return '';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = String(stamp.getUTCDate()).padStart(2, '0');
  const monthName = months[stamp.getUTCMonth()];
  const year = stamp.getUTCFullYear();
  if (format === 'd M Y') return `${day} ${monthName} ${year}`;
  if (format === 'mysql') return `${String(stamp.getUTCFullYear()).padStart(4, '0')}-${String(stamp.getUTCMonth() + 1).padStart(2, '0')}-${String(stamp.getUTCDate()).padStart(2, '0')} ${String(stamp.getUTCHours()).padStart(2, '0')}:${String(stamp.getUTCMinutes()).padStart(2, '0')}:00`;
  return `${day} ${monthName} ${year}`;
}

export function htmlEscape(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function htmlDecode(value) {
  return String(value ?? '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
}
