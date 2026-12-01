import { sanitizeEmail, sanitizeText, sanitizeTextarea } from '../util.js';
import { consumeRateLimit, verifyNonce } from '../security.js';
import { env } from '../env.js';
import { loadSettings } from './settings.js';
import { sendEmail } from '../mailer.js';

const CONTACT_RATE_WINDOW_SECONDS = 15 * 60;
const CONTACT_RATE_MAX = 3;

export async function handleContact({ body, ip }) {
  const nonce = String(body?.nonce ?? '');
  if (!verifyNonce(env.secrets.nonceSecret, 'ml_contact', nonce)) {
    return { ok: false, status: 403, message: 'Your session expired. Please refresh the page and try again.' };
  }

  if (String(body?.website ?? '')) {
    // Honeypot tripped — pretend success without storing or sending.
    return { ok: true, status: 200, message: 'ok' };
  }

  const rateAllowed = consumeRateLimit(`ml_contact_${ip}`, CONTACT_RATE_MAX, CONTACT_RATE_WINDOW_SECONDS);
  if (!rateAllowed) {
    return { ok: false, status: 429, message: 'Too many messages. Please wait a few minutes before trying again.' };
  }

  const name = sanitizeText(body?.name, 100);
  const phone = sanitizeText(body?.phone, 20);
  const email = sanitizeEmail(body?.email);
  const subject = sanitizeText(body?.subject, 255);
  const message = sanitizeTextarea(body?.message, 4000);
  if (!name || !email) {
    return { ok: false, status: 422, message: 'Please complete the required fields: name and email.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, status: 422, message: 'Please enter a valid email address.' };
  }
  if (message.length > 4000) {
    return { ok: false, status: 422, message: 'Your message is too long.' };
  }

  const settings = await loadSettings();
  const to = String(settings?.clinic?.email ?? '') || process.env.ML_ADMIN_EMAIL || 'admin@gmail.com';
  const siteName = String(settings?.clinic?.clinic_name ?? 'Ma Lumière Clinic');
  const mailSubject = subject ? `[${siteName}] Contact form: ${subject}` : `[${siteName}] New contact form message`;
  const htmlBody = `<p><strong>${name}</strong><br/>${email}<br/>${phone || '—'}</p><hr/><p>${message || '—'}</p>`;
  const sendResult = await sendEmail({ to, subject: mailSubject, html: htmlBody, type: 'contact', data: { name, phone, email, subject, message } });
  if (!sendResult.sent) {
    return { ok: false, status: 500, message: 'Sorry, something went wrong sending your message. Please contact us by phone instead.' };
  }

  return { ok: true, status: 200, message: 'Thank you. Your message has been sent — we will get back to you shortly.' };
}
