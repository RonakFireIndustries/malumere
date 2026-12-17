import http from 'node:http';
import { URL } from 'node:url';
import { createHash, createHmac } from 'node:crypto';
import { env, ML } from './env.js';
import { pool, endPool, one, query } from './db.js';
import { consumeRateLimit, verifyNonce, verifyPortalNonce, currentIp, issueNonce } from './security.js';
import { loadSettings, getTreatment, listTreatments, clinicNow } from './services/settings.js';
import * as availability from './services/availability.js';
import * as patients from './services/patients.js';
import * as appointments from './services/appointments.js';
import * as invoices from './services/invoices.js';
import * as payments from './services/payments.js';
import * as portal from './services/portal.js';
import * as admin from './services/admin.js';
import { renderInvoicePdf, renderPrescriptionPdf } from './pdf.js';
import { sendEmail } from './mailer.js';
import { audit } from './services/patients.js';
import { sanitizeText, sanitizeEmail, sanitizeTextarea, sanitizeKey, isValidDate, isValidTime, minuteOfDay, toHM, mlMoney, htmlDecode } from './util.js';
import { handleContact } from './services/contact.js';

const PORT = Number(process.env.PORT || 8787);
const SESSION_COOKIE = 'ml_portal';
const BOOKING_NONCE_ACTION = 'ml_public_booking';
const CONTACT_NONCE_ACTION = 'ml_contact';
const PORTAL_LOGIN_NONCE_ACTION = 'ml_portal_login';

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-robots-tag': 'noindex, nofollow',
  });
  res.end(JSON.stringify(payload));
}

function sendError(res, status, message, code, errors) {
  const data = { message };
  if (code) data.code = code;
  if (errors) data.errors = errors;
  sendJson(res, status, { data });
}

function sendMessage(res, status, message) {
  sendJson(res, status, { message });
}

function setSessionCookie(res, value) {
  const ttl = Math.floor(Date.now() / 1000) + portal.SESSION_TTL_SECONDS;
  const expires = new Date(ttl * 1000).toUTCString();
  res.setHeader(
    'Set-Cookie',
    [`${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${portal.SESSION_TTL_SECONDS}; Expires=${expires}`],
  );
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', [`${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`]);
}

function redirect(res, location) {
  res.writeHead(302, { Location: location, 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' });
  res.end();
}

async function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 1024 * 1024) {
        resolve({});
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      const contentType = String(req.headers['content-type'] ?? '');
      if (contentType.includes('application/json')) {
        try {
          return resolve(JSON.parse(raw));
        } catch {
          return resolve({});
        }
      }
      if (contentType.includes('application/x-www-form-urlencoded')) {
        return resolve(Object.fromEntries(new URLSearchParams(raw)));
      }
      try {
        return resolve(JSON.parse(raw));
      } catch {
        return resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

async function readBodySafe(req) {
  try {
    return await readBody(req);
  } catch {
    return {};
  }
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of String(header).split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) out[key] = value;
  }
  return out;
}

async function currentPortalPatient(req) {
  const cookies = parseCookies(req?.headers?.cookie);
  const pid = portal.verifySessionCookie(env.secrets.portalSecret, cookies[SESSION_COOKIE]);
  if (!pid) return null;
  const patient = await patients.getPatient(pid);
  if (!patient || String(patient.status) !== 'active') return null;
  return patient;
}

/* ------------------------------------------------------------------ */
/* Config                                                             */
/* ------------------------------------------------------------------ */

async function handleConfig() {
  const settings = await loadSettings();
  const treatments = await listTreatments();
  const consultationFee = Number(settings.billing?.consultation_fee ?? 0) || 0;
  const currency = String(settings.billing?.currency ?? 'INR');
  const gatewayResult = await payments.gatewayConfig();
  const gatewayEnabled = !gatewayResult.error;
  const nowValue = clinicNow(ML.gmtOffsetSeconds);
  const nonce = (action) => issueNonce(env.secrets.nonceSecret, action);
  return {
    status: 200,
    body: {
      siteUrl: ML.frontendUrl,
      portalUrl: `${ML.frontendUrl}/patient-portal/`,
      contactNonce: nonce('ml_contact'),
      bookingNonce: nonce('ml_public_booking'),
      restNonce: nonce('wp_rest'),
      portalLoginNonce: nonce('ml_portal_login'),
      treatments,
      consultationTypes: [
        { key: 'new_consultation', label: 'New' },
        { key: 'follow_up', label: 'Follow-up' },
        { key: 'treatment_session', label: 'Treatment' },
      ],
      consultationFee,
      consultationFeeLabel: mlMoney(consultationFee, currency),
      currency,
      clinicName: String(settings.clinic?.clinic_name ?? 'Ma Lumière Clinic'),
      gatewayEnabled,
      gmtOffsetSeconds: ML.gmtOffsetSeconds,
      now: nowValue.value,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Availability                                                        */
/* ------------------------------------------------------------------ */

async function handleAvailability(queryParams, ip) {
  const settings = await loadSettings();
  if (!consumeRateLimit(`ml_rl_slots_${ip}`, 60, 15 * 60)) {
    return { status: 429, body: { data: { message: 'Too many requests. Please wait a moment.' } } };
  }
  const treatmentId = Number(queryParams.get('treatment_id') || 0);
  const doctorId = Number(queryParams.get('doctor_id') || 0);
  const date = String(queryParams.get('date') || '');
  const treatment = treatmentId ? await getTreatment(treatmentId) : null;
  const doctorIdResolved = await appointments.resolveDoctor(settings, doctorId);
  if (!date) {
    const dates = await availability.openDays(settings, treatmentId, doctorId);
    return { status: 200, body: { data: { dates, meta: { treatment, doctor: doctorIdResolved } } } };
  }
  if (!isValidDate(date)) {
    return { status: 400, body: { data: { message: 'Invalid date.' } } };
  }
  const slots = await availability.slotsFor(settings, date, treatmentId, doctorId);
  return { status: 200, body: { data: { date, slots, meta: { treatment, doctor: doctorIdResolved } } } };
}

/* ------------------------------------------------------------------ */
/* Booking                                                            */
/* ------------------------------------------------------------------ */

async function resolvePatientForBooking(body) {
  const firstName = sanitizeText(body?.first_name, 100);
  const lastName = sanitizeText(body?.last_name, 100);
  const email = sanitizeEmail(body?.patient_email);
  const phone = String(body?.phone ?? '').trim().replace(/[^0-9+\-.\s]/g, '');
  const existing = await patients.findByContact(email, phone);
  if (existing) {
    return { patient: existing };
  }
  const created = await patients.createPatient({
    first_name: firstName,
    last_name: lastName,
    email,
    phone,
    date_of_birth: String(body?.date_of_birth ?? ''),
    gender: String(body?.gender ?? ''),
    status: 'active',
  });
  if (created.error) {
    return created;
  }
  const patient = await patients.getPatient(created.id);
  return { patient };
}

async function buildConsultationPayload(settings, appointment) {
  const fee = Number(settings.billing?.consultation_fee ?? 0) || 0;
  const currency = String(settings.billing?.currency ?? 'INR');
  const payload = { fee: 0, currency, invoice_id: 0, pay_nonce: '', gateway_enabled: false, payable: false, fee_label: '' };
  if (fee <= 0) return payload;
  const existing = await invoices.findForAppointment(appointment?.id, 'consultation');
  let invoiceId = existing ? Number(existing.id) : 0;
  if (!invoiceId) {
    const created = await invoices.createInvoice({
      patient_id: Number(appointment?.patient_id ?? 0),
      appointment_id: Number(appointment?.id ?? 0),
      invoice_date: clinicNow(ML.gmtOffsetSeconds).date,
      items: [
        {
          description: 'Consultation fee',
          quantity: 1,
          unit_price: fee,
          item_type: 'consultation',
          treatment_id: appointment?.treatment_id ? Number(appointment.treatment_id) : null,
        },
      ],
    });
    if (created.error) {
      return { ...payload, fee };
    }
    invoiceId = Number(created.id);
  }
  const invoice = invoiceId ? await invoices.getInvoice(invoiceId) : null;
  if (!invoice) return payload;
  const gatewayResult = await payments.gatewayConfig();
  const gatewayEnabled = !gatewayResult.error;
  const balance = Number(invoice.balance_amount ?? 0);
  payload.invoice_id = Number(invoice.id);
  payload.fee = Math.round(balance * 100) / 100;
  payload.pay_nonce = issueNonce(env.secrets.nonceSecret, `ml_booking_pay_${invoice.id}`);
  payload.gateway_enabled = gatewayEnabled;
  payload.payable = gatewayEnabled && balance > 0;
  payload.fee_label = mlMoney(balance, currency);
  return payload;
}

async function handleBooking(body, ip) {
  const settings = await loadSettings();
  const nonce = String(body?._nonce ?? '');
  const nonceOk = verifyNonce(env.secrets.nonceSecret, BOOKING_NONCE_ACTION, nonce);
  if (!nonceOk) {
    return { status: 403, body: { data: { message: 'Your session could not be verified. Please refresh and try again.' } } };
  }
  if (String(body?.ml_website ?? '')) {
    await audit('booking_failed', 'appointment', 0, 'Booking rejected: honeypot triggered');
    return { status: 400, body: { data: { message: 'Your booking could not be submitted. Please contact the clinic directly.' } } };
  }
  const ipAllowed = consumeRateLimit(`ml_rl_book_ip_${ip}`, 5, 15 * 60);
  if (!ipAllowed) {
    return { status: 429, body: { data: { message: 'Too many booking attempts. Please wait a few minutes.' } } };
  }
  const email = sanitizeEmail(body?.patient_email);
  if (email) {
    const emailHash = createHash('sha256').update(email.toLowerCase()).digest('hex');
    const emailAllowed = consumeRateLimit(`ml_rl_book_email_${emailHash}`, 3, 60 * 60);
    if (!emailAllowed) {
      return { status: 429, body: { data: { message: 'Too many bookings for this email address. Please contact the clinic.' } } };
    }
  }

  const idempotencyKey = String(body?.idempotency_key ?? '').slice(0, 64);
  let appointmentId = 0;
  if (idempotencyKey) {
    const existing = await appointments.getByIdempotency(idempotencyKey);
    if (existing) appointmentId = Number(existing.id);
  }
  if (!appointmentId) {
    const resolved = await resolvePatientForBooking(body);
    if (resolved.error) {
      return { status: 400, body: { data: { message: 'Please check the patient details.', code: resolved.error.code, errors: resolved.error.errors } } };
    }
    const patient = resolved.patient;
    const upcoming = await appointments.upcomingForPatient(Number(patient?.id ?? 0));
    if (upcoming) {
      return { status: 400, body: { data: { message: `You already have an upcoming appointment (${upcoming.booking_reference}). Please contact the clinic to change it.`, code: 'ml_booking_duplicate' } } };
    }
    const doctorId = Number(body?.doctor_id) || 0;
    const doctor = await appointments.resolveDoctor(settings, doctorId);
    const treatmentId = Number(body?.treatment_id) || 0;
    const duration = await appointments.effectiveDuration(settings, treatmentId);
    const endTime = toHM(minuteOfDay(String(body?.time ?? '00:00')) + duration);
    const slotDate = String(body?.appointment_date ?? '');
    const slotStart = String(body?.time ?? '');
    if (await appointments.slotIsTaken(slotDate, slotStart, endTime, doctor, 0)) {
      return { status: 400, body: { data: { message: 'That time is no longer available. Please pick another slot.', code: 'ml_appointment_conflict' } } };
    }
    const created = await appointments.createAppointment({
      patient_id: Number(patient?.id ?? 0),
      doctor_user_id: doctor || null,
      treatment_id: treatmentId || null,
      appointment_date: slotDate,
      start_time: slotStart,
      end_time: endTime,
      status: 'pending',
      appointment_type: String(body?.appointment_type ?? 'new_consultation'),
      notes: String(body?.notes ?? ''),
      source: 'website',
      patient_message: String(body?.patient_message ?? ''),
      confirmation_sent: 0,
      idempotency_key: idempotencyKey || null,
    });
    if (created.error) {
      return { status: 400, body: { data: { message: created.error.message, code: created.error.code } } };
    }
    appointmentId = Number(created.id);
  }
  const appointment = await appointments.getAppointment(appointmentId);
  if (!appointment) {
    return { status: 400, body: { data: { message: 'Booking could not be completed.', code: 'ml_appointment_not_found' } } };
  }
  const consultation = await buildConsultationPayload(settings, appointment);
  return { status: 201, body: { data: { ...appointment, consultation }, meta: { created: true } } };
}

/* ------------------------------------------------------------------ */
/* Razorpay                                                           */
/* ------------------------------------------------------------------ */

async function handleBookingPaymentOrder(body, ip) {
  const invoiceId = Number(body?.invoice_id || 0);
  const payNonce = String(body?.pay_nonce ?? '');
  const expectedNonce = issueNonce(env.secrets.nonceSecret, `ml_booking_pay_${invoiceId}`);
  if (payNonce !== expectedNonce) {
    return { status: 403, body: { data: { message: 'This payment session is no longer valid. Please contact the clinic.', code: 'ml_booking_pay_nonce' } } };
  }
  const invoice = await invoices.getInvoice(invoiceId);
  if (!invoice) {
    return { status: 404, body: { data: { message: 'Invoice not found.', code: 'ml_invoice_not_found' } } };
  }
  if (!invoice.appointment_id || String(invoice.payment_status) === 'void' || String(invoice.payment_status) === 'paid') {
    return { status: 400, body: { data: { message: 'This invoice can no longer be paid online.', code: 'ml_booking_pay_closed' } } };
  }
  if (!consumeRateLimit(`ml_rl_bookpay_${ip}`, 10, 15 * 60)) {
    return { status: 429, body: { data: { message: 'Too many payment attempts. Please wait a few minutes.' } } };
  }
  const result = await payments.createRazorpayOrder(invoiceId, false);
  if (result.error) {
    return { status: paymentErrorStatus(result.error), body: { data: { message: result.error.message, code: result.error.code } } };
  }
  const order = result.order;
  const payment = result.payment;
  return {
    status: 200,
    body: { data: { order_id: order.order_id, amount: order.amount, currency: order.currency, key_id: order.keyId, receipt: order.receipt }, meta: { payment } },
  };
}

async function handleRazorpayVerify(body, invoiceId) {
  const result = await payments.verifyRazorpayPayment(invoiceId, body);
  if (result.error) {
    return { status: paymentErrorStatus(result.error), body: { data: { message: result.error.message, code: result.error.code } } };
  }
  return { status: 200, body: { data: { payment: result.payment, invoice: result.invoice, duplicate: Boolean(result.duplicate) } } };
}

async function handlePortalRazorpayOrder(invoiceId, nonceHeader, req) {
  const patient = await currentPortalPatient(req);
  if (!patient) {
    return { status: 401, body: { data: { message: 'No active portal session.' } } };
  }
  const invoice = await invoices.getInvoice(invoiceId);
  if (!invoice) {
    return { status: 404, body: { data: { message: 'Invoice not found.', code: 'ml_invoice_not_found' } } };
  }
  if (Number(invoice.patient_id) !== Number(patient.id)) {
    return { status: 403, body: { data: { message: 'Not allowed.', code: 'ml_portal_forbidden' } } };
  }
  const nonceOk = verifyPortalNonce(env.secrets.portalSecret, patient.id, nonceHeader);
  if (!nonceOk) {
    return { status: 403, body: { data: { message: 'Your session expired. Please refresh the page and try again.' } } };
  }
  const result = await payments.createRazorpayOrder(invoiceId, true);
  if (result.error) {
    return { status: paymentErrorStatus(result.error), body: { data: { message: result.error.message, code: result.error.code } } };
  }
  const order = result.order;
  const payment = result.payment;
  return {
    status: 200,
    body: { data: { order_id: order.order_id, amount: order.amount, currency: order.currency, key_id: order.keyId, receipt: order.receipt }, meta: { payment } },
  };
}

function paymentErrorStatus(error) {
  if (error?.status) return error.status;
  if (error?.code === 'ml_invoice_not_found') return 404;
  if (error?.code === 'ml_razorpay_disabled' || error?.code === 'ml_razorpay_config') return 503;
  return 400;
}

/* ------------------------------------------------------------------ */
/* Portal                                                             */
/* ------------------------------------------------------------------ */

async function handlePortalSession(req, res) {
  const patient = await currentPortalPatient(req);
  if (!patient) {
    return sendMessage(res, 401, 'No active portal session.');
  }
  const session = await portal.buildSession(patient);
  return sendJson(res, 200, session);
}

async function issueMagicForPatient(patientId) {
  return portal.issueMagicTokenForPatient(Number(patientId) || 0);
}

async function requestPortalLogin({ email, phone }) {
  const patient = await patients.findByContact(email, phone);
  const magic = await issueMagicForPatient(patient?.id ?? 0);
  const sendResult = await sendEmail({
    to: String(patient?.email ?? ''),
    subject: 'Your patient portal sign-in link',
    html: `<p>Use the link below to open your patient portal.</p><p><a href="${ML.frontendUrl}/patient-portal/?ml_portal=magic&amp;t=${magic.token}">Open my patient portal</a></p>`,
    type: 'portal_magic_link',
    data: { patient_id: Number(patient?.id ?? 0), uid: String(patient?.patient_uid ?? '') },
  });
  await audit('portal_login_sent', 'patient', Number(patient?.id ?? 0), `Portal magic link emailed to ${String(patient?.patient_uid ?? '')}`.slice(0, 255));
  return { ok: Boolean(patient) ? sendResult.sent : true };
}

async function handlePortalLogin(body, ip) {
  const nonce = String(body?.nonce ?? '');
  const nonceOk = verifyNonce(env.secrets.nonceSecret, PORTAL_LOGIN_NONCE_ACTION, nonce);
  if (!nonceOk) {
    return { status: 403, body: { message: 'Your session expired. Please refresh the page and try again.' } };
  }
  const email = sanitizeEmail(body?.email);
  const phone = String(body?.phone ?? '').replace(/[^0-9+]/g, '');
  if (!email && !phone) {
    return { status: 422, body: { message: 'Please enter your phone number or the email address you gave the clinic.' } };
  }
  const rateAllowed = consumeRateLimit(`ml_rl_portal_${ip}`, 5, 900);
  if (!rateAllowed) {
    return { status: 429, body: { message: 'Too many requests. Please wait a few minutes.' } };
  }
  const result = await requestPortalLogin({ email, phone });
  return { status: 200, body: { message: 'If a matching record exists, a sign-in link has been sent to that email address. It expires in 15 minutes.', sent: result.ok } };
}

/* ------------------------------------------------------------------ */
/* Contact                                                            */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* HTTP server                                                       */
/* ------------------------------------------------------------------ */

/**
 * Map the clean /api/... URLs used by the frontend onto the original
 * WordPress-style backend routes. The old routes stay available for callers
 * that still use them.
 */
function normalizeApiPath(pathname) {
  let path = String(pathname ?? '').replace(/\/+$/, '') || '/';
  const aliases = [
    [/^\/api\/config$/, '/wp-json/ml-frontend/v1/config'],
    [/^\/api\/contact$/, '/wp-json/ml/v1/contact'],
    [/^\/api\/appointment(?=\/)/, '/wp-json/ml-clinic/v1/appointments'],
    [/^\/api\/wp\/appointments(?=\/)/, '/wp-json/ml-clinic/v1/appointments'],
    [/^\/api\/wp\/invoices(?=\/)/, '/wp-json/ml-clinic/v1/invoices'],
    [/^\/api\/wp\/portal(?=\/)/, '/wp-json/ml-clinic/v1/portal'],
    [/^\/api\/admin(?=\/)/, '/wp-json/ml-admin/v1'],
    [/^\/api\/portal(?=\/)/, '/wp-json/ml-frontend/v1/portal'],
    [/^\/api\/ml-frontend(?=\/)/, '/wp-json/ml-frontend'],
    [/^\/api\/ml-clinic(?=\/)/, '/wp-json/ml-clinic'],
    [/^\/api\/ml-admin(?=\/)/, '/wp-json/ml-admin'],
    [/^\/api\/ml(?=\/)/, '/wp-json/ml'],
  ];
  for (const [pattern, replacement] of aliases) {
    if (pattern.test(path)) return path.replace(pattern, replacement);
  }
  return path;
}

const server = http.createServer(async (req, res) => {
  const started = Date.now();
  const requestUrl = new URL(req.url ?? '/', 'http://localhost');
  requestUrl.pathname = normalizeApiPath(requestUrl.pathname);
  req.url = `${requestUrl.pathname}${requestUrl.search}`;
  const url = requestUrl;
  const pathname = url.pathname;
  const method = (req.method ?? 'GET').toUpperCase();
  try {
    if (method === 'GET' && (pathname === '/' || pathname === '/index.php')) {
      const action = sanitizeKey(url.searchParams.get('ml_portal') ?? '');
      if (action === 'magic') {
        const token = url.searchParams.get('t') ?? '';
        const consumed = await portal.consumeMagicToken(token);
        const patient = consumed.patient;
        if (!patient) {
          await audit('portal_login_consumed', 'patient', 0, 'Portal login rejected: invalid or expired magic token.');
          return redirect(res, `${ML.frontendUrl}/patient-portal/?ml_login=invalid`);
        }
        const value = portal.sessionCookieValue(env.secrets.portalSecret, Number(patient.id));
        setSessionCookie(res, value);
        await audit('portal_login_consumed', 'patient', Number(patient.id), `Portal session started for ${String(patient.patient_uid ?? '')}`);
        return redirect(res, `${ML.frontendUrl}/patient-portal/?ml_login=ok`);
      }
      if (action === 'logout') {
        const patient = await currentPortalPatient(req);
        if (patient) {
          await audit('portal_logout', 'patient', Number(patient.id), 'Portal session ended.');
        }
        clearSessionCookie(res);
        return redirect(res, `${ML.frontendUrl}/patient-portal/`);
      }
      if (action === 'pdf') {
        const kind = sanitizeKey(url.searchParams.get('kind') ?? '');
        const id = Number(url.searchParams.get('id') ?? 0);
        const patient = await currentPortalPatient(req);
        if (!patient) {
          return sendMessage(res, 401, 'Your session has expired. Please request a new sign-in link.');
        }
        if (!id || !['prescription', 'invoice'].includes(kind)) {
          return sendMessage(res, 400, 'Invalid request.');
        }
        if (kind === 'prescription') {
          const prescription = await one('SELECT * FROM wp_ml_prescriptions WHERE id = ?', [id]);
          const items = await query('SELECT * FROM wp_ml_prescription_items WHERE prescription_id = ? ORDER BY sort_order ASC, id ASC', [id]);
          if (!prescription || Number(prescription.patient_id) !== Number(patient.id)) {
            return sendMessage(res, 404, 'Document not found.');
          }
          const pdfResult = await renderPrescriptionPdf({ prescription, items, doctor: { first_name: patient.first_name, last_name: patient.last_name } });
          await audit('portal_pdf_downloaded', 'prescription', id, `Prescription ${String(prescription.prescription_number ?? '')} downloaded from the portal.`);
          res.writeHead(200, {
            'content-type': 'application/pdf',
            'content-disposition': `inline; filename="${pdfResult.filename}"`,
            'cache-control': 'no-store',
            'x-robots-tag': 'noindex, nofollow',
          });
          return res.end(pdfResult.data);
        }
        const invoice = await invoices.getInvoice(id);
        const items = await invoices.itemsForInvoice(id);
        if (!invoice || Number(invoice.patient_id) !== Number(patient.id)) {
          return sendMessage(res, 404, 'Document not found.');
        }
        const pdfResult = await renderInvoicePdf({ invoice, patient, items });
        await audit('portal_pdf_downloaded', 'invoice', id, `Invoice ${String(invoice.invoice_number ?? '')} downloaded from the portal.`);
        res.writeHead(200, {
          'content-type': 'application/pdf',
          'content-disposition': `inline; filename="${pdfResult.filename}"`,
          'cache-control': 'no-store',
          'x-robots-tag': 'noindex, nofollow',
        });
        return res.end(pdfResult.data);
      }
      return redirect(res, `${ML.frontendUrl}/patient-portal/`);
    }

    if (method === 'POST' && (pathname === '/' || pathname === '/index.php')) {
      const body = await readBodySafe(req);
      if (String(body?.ml_action ?? '') === 'portal_request') {
        const nonce = String(body?._wpnonce ?? body?.nonce ?? '');
        const nonceOk = verifyNonce(env.secrets.nonceSecret, PORTAL_LOGIN_NONCE_ACTION, nonce);
        if (!nonceOk) {
          return redirect(res, `${ML.frontendUrl}/patient-portal/?ml_login=invalid`);
        }
        const email = sanitizeEmail(body?.email);
        const phone = String(body?.phone ?? '').replace(/[^0-9+]/g, '');
        if (!email && !phone) {
          return redirect(res, `${ML.frontendUrl}/patient-portal/?ml_login=empty`);
        }
        const result = await requestPortalLogin({ email, phone });
        const flag = result.ok ? 'sent' : 'error';
        return redirect(res, `${ML.frontendUrl}/patient-portal/?ml_login=${flag}`);
      }
      return sendMessage(res, 404, 'Not found.');
    }

    if (method === 'GET' && pathname === '/wp-json/ml-frontend/v1/config') {
      const result = await handleConfig();
      return sendJson(res, result.status, result.body);
    }

    if (method === 'POST' && pathname === '/wp-json/ml-frontend/v1/portal/login') {
      const body = await readBodySafe(req);
      const result = await handlePortalLogin(body, currentIp(req.headers));
      return sendJson(res, result.status, result.body);
    }

    if (method === 'GET' && pathname === '/wp-json/ml-frontend/v1/portal/session') {
      const result = await handlePortalSession(req, res);
      return sendJson(res, result.status, result.body);
    }

    if (method === 'GET' && pathname === '/wp-json/ml-clinic/v1/appointments/availability') {
      const result = await handleAvailability(url.searchParams, currentIp(req.headers));
      return sendJson(res, result.status, result.body);
    }

    if (method === 'POST' && pathname === '/wp-json/ml-clinic/v1/appointments/book') {
      const body = await readBodySafe(req);
      const result = await handleBooking(body, currentIp(req.headers));
      return sendJson(res, result.status, result.body);
    }

    if (method === 'POST' && /^\/wp-json\/ml-clinic\/v1\/appointments\/book\/payment-order\/?$/.test(pathname)) {
      const body = await readBodySafe(req);
      const result = await handleBookingPaymentOrder(body, currentIp(req.headers));
      return sendJson(res, result.status, result.body);
    }

    const portalInvoiceOrderMatch = /^\/wp-json\/ml-clinic\/v1\/portal\/invoices\/(\d+)\/razorpay-order\/?$/.exec(pathname);
    if (method === 'POST' && portalInvoiceOrderMatch) {
      const result = await handlePortalRazorpayOrder(Number(portalInvoiceOrderMatch[1]), req.headers['x-ml-portal'], req);
      return sendJson(res, result.status, result.body);
    }

    const invoiceVerifyMatch = /^\/wp-json\/ml-clinic\/v1\/invoices\/(\d+)\/razorpay-verify\/?$/.exec(pathname);
    if (method === 'POST' && invoiceVerifyMatch) {
      const body = await readBodySafe(req);
      const result = await handleRazorpayVerify(body, Number(invoiceVerifyMatch[1]));
      return sendJson(res, result.status, result.body);
    }

    if (method === 'POST' && pathname === '/wp-json/ml/v1/contact') {
      const body = await readBodySafe(req);
      const result = await handleContact(body, currentIp(req.headers));
      return sendJson(res, result.status, { success: result.ok, message: result.message });
    }

    /* ------------------------------------------------------------------ */
    /* Admin panel                                                        */
    /* ------------------------------------------------------------------ */

    if (method === 'POST' && pathname === '/wp-json/ml-admin/v1/auth/login') {
      const body = await readBodySafe(req);
      const result = await admin.handleAdminLogin(body);
      return sendJson(res, result.status, result.body);
    }

    async function adminGuard(req, res) {
      const auth = admin.authenticateAdmin(req);
      if (!auth.ok) {
        return sendJson(res, auth.status, { data: { message: auth.message } });
      }
      return true;
    }

    if (method === 'POST' && pathname === '/wp-json/ml-admin/v1/auth/logout') {
      const ok = await adminGuard(req, res);
      if (!ok) return;
      const result = await admin.handleAdminLogout(req);
      return sendJson(res, result.status, result.body);
    }

    if (method === 'GET' && pathname === '/wp-json/ml-admin/v1/appointments') {
      const ok = await adminGuard(req, res);
      if (!ok) return;
      const result = await admin.handleAdminAppointments({
        status: url.searchParams.get('status') ?? '',
        patientId: Number(url.searchParams.get('patientId') ?? 0) || 0,
        from: url.searchParams.get('from') ?? '',
        to: url.searchParams.get('to') ?? '',
        page: Number(url.searchParams.get('page') ?? 1) || 1,
        perPage: Number(url.searchParams.get('perPage') ?? 20) || 20,
      });
      return sendJson(res, result.status, result.body);
    }

    const adminAppointmentStatusMatch = /^\/wp-json\/ml-admin\/v1\/appointments\/(\d+)\/status\/?$/.exec(pathname);
    if (method === 'POST' && adminAppointmentStatusMatch) {
      const ok = await adminGuard(req, res);
      if (!ok) return;
      const body = await readBodySafe(req);
      const result = await admin.handleAdminAppointmentStatus({ id: Number(adminAppointmentStatusMatch[1]), status: body?.status });
      return sendJson(res, result.status, result.body);
    }

    if (method === 'GET' && pathname === '/wp-json/ml-admin/v1/patients') {
      const ok = await adminGuard(req, res);
      if (!ok) return;
      const result = await admin.handleAdminPatients({
        search: url.searchParams.get('search') ?? '',
        status: url.searchParams.get('status') ?? '',
        page: Number(url.searchParams.get('page') ?? 1) || 1,
        perPage: Number(url.searchParams.get('perPage') ?? 20) || 20,
      });
      return sendJson(res, result.status, result.body);
    }

    const adminPatientMatch = /^\/wp-json\/ml-admin\/v1\/patients\/(\d+)/.exec(pathname);
    if (method === 'GET' && adminPatientMatch) {
      const ok = await adminGuard(req, res);
      if (!ok) return;
      const result = await admin.handleAdminPatient(Number(adminPatientMatch[1]));
      return sendJson(res, result.status, result.body);
    }

    if (method === 'GET' && pathname === '/wp-json/ml-admin/v1/prescriptions') {
      const ok = await adminGuard(req, res);
      if (!ok) return;
      const result = await admin.handleAdminPrescriptions({
        patientId: Number(url.searchParams.get('patientId') ?? 0) || 0,
        page: Number(url.searchParams.get('page') ?? 1) || 1,
        perPage: Number(url.searchParams.get('perPage') ?? 20) || 20,
      });
      return sendJson(res, result.status, result.body);
    }

    if (method === 'POST' && pathname === '/wp-json/ml-admin/v1/prescriptions') {
      const ok = await adminGuard(req, res);
      if (!ok) return;
      const body = await readBodySafe(req);
      const result = await admin.handleAdminCreatePrescription(body);
      return sendJson(res, result.status, result.body);
    }

    const adminPrescriptionMatch = /^\/wp-json\/ml-admin\/v1\/prescriptions\/(\d+)/.exec(pathname);
    if (method === 'PUT' && adminPrescriptionMatch) {
      const ok = await adminGuard(req, res);
      if (!ok) return;
      const body = await readBodySafe(req);
      const result = await admin.handleAdminUpdatePrescription({
        id: Number(adminPrescriptionMatch[1]),
        status: body?.status,
        version: body?.version,
        diagnosis: body?.diagnosis,
        advice: body?.advice,
        followUpDate: body?.follow_up_date,
        items: body?.items,
      });
      return sendJson(res, result.status, result.body);
    }

    if (method === 'DELETE' && adminPrescriptionMatch) {
      const ok = await adminGuard(req, res);
      if (!ok) return;
      const result = await admin.handleAdminDeletePrescription({ id: Number(adminPrescriptionMatch[1]) });
      return sendJson(res, result.status, result.body);
    }

    if (method === 'GET' && pathname === '/wp-json/ml-admin/v1/invoices') {
      const ok = await adminGuard(req, res);
      if (!ok) return;
      const result = await admin.handleAdminInvoices({
        patientId: Number(url.searchParams.get('patientId') ?? 0) || 0,
        status: url.searchParams.get('status') ?? '',
        from: url.searchParams.get('from') ?? '',
        to: url.searchParams.get('to') ?? '',
        search: url.searchParams.get('search') ?? '',
        page: Number(url.searchParams.get('page') ?? 1) || 1,
        perPage: Number(url.searchParams.get('perPage') ?? 20) || 20,
      });
      return sendJson(res, result.status, result.body);
    }

    const adminInvoiceMatch = /^\/wp-json\/ml-admin\/v1\/invoices\/(\d+)/.exec(pathname);
    if (method === 'GET' && adminInvoiceMatch) {
      const ok = await adminGuard(req, res);
      if (!ok) return;
      const result = await admin.handleAdminInvoice(Number(adminInvoiceMatch[1]));
      return sendJson(res, result.status, result.body);
    }

    const adminInvoicePaymentMatch = /^\/wp-json\/ml-admin\/v1\/invoices\/(\d+)\/payments\/?$/.exec(pathname);
    if (method === 'POST' && adminInvoicePaymentMatch) {
      const ok = await adminGuard(req, res);
      if (!ok) return;
      const body = await readBodySafe(req);
      const result = await admin.handleAdminInvoicePayment({ id: Number(adminInvoicePaymentMatch[1]), amount: body?.amount, method: body?.method });
      return sendJson(res, result.status, result.body);
    }

    if (method === 'GET' && pathname === '/wp-json/ml-admin/v1/inventory') {
      const ok = await adminGuard(req, res);
      if (!ok) return;
      const result = await admin.handleAdminInventory({
        search: url.searchParams.get('search') ?? '',
        stock: url.searchParams.get('stock') ?? '',
        page: Number(url.searchParams.get('page') ?? 1) || 1,
        perPage: Number(url.searchParams.get('perPage') ?? 20) || 20,
      });
      return sendJson(res, result.status, result.body);
    }

    if (method === 'POST' && pathname === '/wp-json/ml-admin/v1/inventory') {
      const ok = await adminGuard(req, res);
      if (!ok) return;
      const body = await readBodySafe(req);
      const result = await admin.handleAdminCreateInventoryItem(body);
      return sendJson(res, result.status, result.body);
    }

    const adminInventoryAdjustMatch = /^\/wp-json\/ml-admin\/v1\/inventory\/(\d+)\/adjust\/?$/.exec(pathname);
    if (method === 'POST' && adminInventoryAdjustMatch) {
      const ok = await adminGuard(req, res);
      if (!ok) return;
      const body = await readBodySafe(req);
      const result = await admin.handleAdminAdjustInventory({ id: Number(adminInventoryAdjustMatch[1]), change_quantity: body?.change_quantity, reason: body?.reason });
      return sendJson(res, result.status, result.body);
    }

    const adminInventoryMatch = /^\/wp-json\/ml-admin\/v1\/inventory\/(\d+)\/?$/.exec(pathname);
    if (method === 'GET' && adminInventoryMatch) {
      const ok = await adminGuard(req, res);
      if (!ok) return;
      const result = await admin.handleAdminInventoryItem(Number(adminInventoryMatch[1]));
      return sendJson(res, result.status, result.body);
    }

    if (method === 'PUT' && adminInventoryMatch) {
      const ok = await adminGuard(req, res);
      if (!ok) return;
      const body = await readBodySafe(req);
      const result = await admin.handleAdminUpdateInventoryItem({ id: Number(adminInventoryMatch[1]), ...body });
      return sendJson(res, result.status, result.body);
    }

    return sendJson(res, 404, { data: { message: 'Not found.' } });
  } catch (error) {
    console.error('[ml-backend] Unhandled error', { method, pathname, error: String(error?.message ?? error), stack: String(error?.stack ?? '') });
    if (!res.headersSent) {
      return sendJson(res, 500, { data: { message: 'Something went wrong. Please try again.' } });
    }
    res.end();
  }
});

server.listen(PORT, async () => {
  console.log(`[ml-backend] Ma Lumière backend listening on :${PORT}`);
  try {
    await pool.query('SELECT 1');
    console.log('[ml-backend] Database connection OK');
  } catch (error) {
    console.error('[ml-backend] Database connection failed', String(error?.message ?? error));
  }
});

async function shutdown(signal) {
  console.log(`[ml-backend] Received ${signal}, shutting down`);
  server.close(async () => {
    await endPool();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 10000).unref();
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('uncaughtException', (error) => console.error('[ml-backend] Uncaught exception', String(error)));
process.on('unhandledRejection', (reason) => console.error('[ml-backend] Unhandled rejection', String(reason)));

export { server };
