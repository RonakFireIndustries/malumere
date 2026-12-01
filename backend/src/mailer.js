import nodemailer from 'nodemailer';
import fs from 'node:fs';
import path from 'node:path';
import { env } from './env.js';
import { log } from './logger.js';

const OUTBOX_DIR = path.resolve(env.backendDir, '.cache', 'outbox');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (env.mail.host) {
    transporter = nodemailer.createTransport({
      host: env.mail.host,
      port: env.mail.port,
      secure: env.mail.port === 465,
      auth: env.mail.user ? { user: env.mail.user, pass: env.mail.pass } : undefined,
    });
  }
  return transporter;
}

export async function sendEmail({ to, subject, html, text, type = '', data = {}, from }) {
  const normalizedTo = String(to ?? '').trim().toLowerCase();
  const normalizedSubject = String(subject ?? '').trim();
  const htmlBody = String(html ?? '');

  if (env.mail.host) {
    const transporterInstance = getTransporter();
    if (transporterInstance) {
      try {
        const info = await transporterInstance.sendMail({
          from: from || env.mail.from || 'Ma Lumière Clinic <no-reply@malumere.clinic>',
          to: normalizedTo,
          subject: normalizedSubject,
          html: htmlBody,
          text: text || htmlBody.replace(/<[^>]*>/g, ''),
          ...(type ? { headers: { 'X-ML-Type': type } } : {}),
        });
        return { sent: true, via: 'smtp', info };
      } catch (error) {
        log('Email send failed', { type, to: normalizedTo, error: String(error?.message ?? error) });
        return { sent: false, via: 'smtp', error: String(error?.message ?? error) };
      }
    }
  }

  // Local development outbox fallback — never fake success, report delivery state.
  try {
    fs.mkdirSync(OUTBOX_DIR, { recursive: true });
    const fileName = `ml-${type || 'notification'}-${Date.now()}-${Math.floor(Math.random() * 1e6)}.json`;
    const record = {
      at: new Date().toISOString(),
      type,
      to: normalizedTo,
      subject: normalizedSubject,
      html: htmlBody,
      text: String(text ?? ''),
      data,
    };
    fs.writeFileSync(path.join(OUTBOX_DIR, fileName), JSON.stringify(record, null, 2), { mode: 0o600 });
    return { sent: true, via: 'outbox', file: fileName };
  } catch (error) {
    log('Email outbox write failed', { type, error: String(error?.message ?? error) });
    return { sent: false, via: 'outbox', error: String(error?.message ?? error) };
  }
}

export function isSmtpConfigured() {
  return Boolean(env.mail.host);
}
