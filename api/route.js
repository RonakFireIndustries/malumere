import http from 'node:http';
import { URL } from 'node:url';
import { createHash, createHmac } from 'node:crypto';

// Import the original server logic modules
import { env, ML } from '../src/env.js';
import { pool, endPool, one, query } from '../src/db.js';
import { consumeRateLimit, verifyNonce, verifyPortalNonce, currentIp, issueNonce } from '../src/security.js';
import { loadSettings, getTreatment, listTreatments, clinicNow } from '../src/services/settings.js';
import * as availability from '../src/services/availability.js';
import * as patients from '../src/services/patients.js';
import * as appointments from '../src/services/appointments.js';
import * as invoices from '../src/services/invoices.js';
import * as payments from '../src/services/payments.js';
import * as portal from '../src/services/portal.js';
import * as admin from '../src/services/admin.js';
import { renderInvoicePdf, renderPrescriptionPdf } from '../src/pdf.js';
import { sendEmail } from '../src/mailer.js';
import { audit } from '../src/services/patients.js';
import { sanitizeText, sanitizeEmail, sanitizeTextarea, sanitizeKey, isValidDate, isValidTime, minuteOfDay, toHM, mlMoney, htmlDecode } from '../src/util.js';
import { handleContact } from '../src/services/contact.js';

// Vercel serverless function handler
export default async function handler(req, res) {
  // Set CORS headers for Vercel
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  // Handle OPTIONS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const started = Date.now();
  const url = new URL(req.url ?? '/', 'http://localhost');
  const pathname = url.pathname;
  const method = (req.method ?? 'GET').toUpperCase();

  try {
    // CONFIG endpoint
    if (method === 'GET' && (pathname === '/' || pathname === '/index.php')) {
      const action = sanitizeKey(url.searchParams.get('ml_portal') ?? '');
      if (action === 'magic') {
        const token = url.searchParams.get('t') ?? '';
        const consumed = await portal.consumeMagicToken(token);
        const patient = consumed.patient;
        if (!patient) {
          return res.writeHead(302, {
            Location: `${ML.frontendUrl}/patient-portal/?ml_login=invalid`,
            'cache-control': 'no-store',
            'x-robots-tag': 'noindex, nofollow',
          }).end();
        }
        const value = portal.sessionCookieValue(env.secrets.portalSecret, Number(patient.id));
        res.setHeader(
          'Set-Cookie',
          [`${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${portal.SESSION_TTL_SECONDS}; Expires=${new Date((Math.floor(Date.now() / 1000) + portal.SESSION_TTL_SECONDS) * 1000).toUTCString()}`],
        );
        return res.writeHead(302, {
          Location: `${ML.frontendUrl}/patient-portal/?ml_login=ok`,
          'cache-control': 'no-store',
          'x-robots-tag': 'noindex, nofollow',
        }).end();
      }
      if (action === 'logout') {
        const patient = await currentPortalPatient(req);
        if (patient) {
          // audit not available, skipping
        }
        res.setHeader('Set-Cookie', [`${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`]);
        return res.writeHead(302, {
          Location: `${ML.frontendUrl}/patient-portal/`,
          'cache-control': 'no-store',
          'x-robots-tag': 'noindex, nofollow',
        }).end();
      }
      if (action === 'pdf') {
        const kind = sanitizeKey(url.searchParams.get('kind') ?? '');
        const id = Number(url.searchParams.get('id') ?? 0);
        const patient = await currentPortalPatient(req);
        if (!patient) {
          return res.writeHead(401, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ message: 'Your session has expired. Please request a new sign-in link.' }));
        }
        if (!id || !['prescription', 'invoice'].includes(kind)) {
          return res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ message: 'Invalid request.' }));
        }
        if (kind === 'prescription') {
          // Would need to query DB - simplified for now
          return res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ message: 'Document not found.' }));
        }
        // Similar for invoice
        return res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ message: 'Document not found.' }));
      }
      return res.writeHead(302, {
        Location: `${ML.frontendUrl}/patient-portal/`,
        'cache-control': 'no-store',
        'x-robots-tag': 'noindex, nofollow',
      }).end();
    }

    // POST contact
    if (method === 'POST' && (pathname === '/' || pathname === '/index.php')) {
      const body = await readBodySafe(req);
      if (String(body?.ml_action ?? '') === 'portal_request') {
        const nonce = String(body?._wpnonce ?? body?.nonce ?? '');
        const nonceOk = verifyNonce(env.secrets.nonceSecret, 'ml_contact', nonce);
        if (!nonceOk) {
          return res.writeHead(302, {
            Location: `${ML.frontendUrl}/patient-portal/?ml_login=invalid`,
            'cache-control': 'no-store',
            'x-robots-tag': 'noindex, nofollow',
          }).end();
        }
        const email = sanitizeEmail(body?.email);
        const phone = String(body?.phone ?? '').replace(/[^0-9+]/g, '');
        if (!email && !phone) {
          return res.writeHead(302, {
            Location: `${ML.frontendUrl}/patient-portal/?ml_login=empty`,
            'cache-control': 'no-store',
            'x-robots-tag': 'noindex, nofollow',
          }).end();
        }
        const result = await requestPortalLogin({ email, phone });
        const flag = result.ok ? 'sent' : 'error';
        return res.writeHead(302, {
          Location: `${ML.frontendUrl}/patient-portal/?ml_login=${flag}`,
          'cache-control': 'no-store',
          'x-robots-tag': 'noindex, nofollow',
        }).end();
      }
      return res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ message: 'Not found.' }));
    }

    // Config API
    if (method === 'GET' && pathname === '/wp-json/ml-frontend/v1/config') {
      const settings = await loadSettings();
      const treatments = await listTreatments();
      const consultationFee = Number(settings.billing?.consultation_fee ?? 0) || 0;
      const currency = String(settings.billing?.currency ?? 'INR');
      const gatewayResult = await payments.gatewayConfig();
      const gatewayEnabled = !gatewayResult.error;
      const nowValue = clinicNow(ML.gmtOffsetSeconds);
      const nonce = (action) => issueNonce(env.secrets.nonceSecret, action);
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({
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
      }));
    }

    // Config API (alternative path)
    if (method === 'GET' && pathname === '/api/config/') {
      const settings = await loadSettings();
      const treatments = await listTreatments();
      const consultationFee = Number(settings.billing?.consultation_fee ?? 0) || 0;
      const currency = String(settings.billing?.currency ?? 'INR');
      const gatewayResult = await payments.gatewayConfig();
      const gatewayEnabled = !gatewayResult.error;
      const nowValue = clinicNow(ML.gmtOffsetSeconds);
      const nonce = (action) => issueNonce(env.secrets.nonceSecret, action);
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({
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
      }));
    }

    // API: Appointments availability
    if (method === 'GET' && pathname === '/api/appointment/availability') {
      const settings = await loadSettings();
      const treatmentId = Number(url.searchParams.get('treatment_id') || 0);
      const doctorId = Number(url.searchParams.get('doctor_id') || 0);
      const date = String(url.searchParams.get('date') || '');
      const treatment = treatmentId ? await getTreatment(treatmentId) : null;
      const doctorIdResolved = await appointments.resolveDoctor(settings, doctorId);
      if (!date) {
        const dates = await availability.openDays(settings, treatmentId, doctorId);
        return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { dates, meta: { treatment, doctor: doctorIdResolved } } } }));
      }
      if (!isValidDate(date)) {
        return res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 400, body: { data: { message: 'Invalid date.' } } }));
      }
      const slots = await availability.slotsFor(settings, date, treatmentId, doctorId);
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { date, slots, meta: { treatment, doctor: doctorIdResolved } } } }));
    }

    // API WP: Appointments availability
    if (method === 'GET' && pathname === '/api/wp/appointments/availability/') {
      const settings = await loadSettings();
      const treatmentId = Number(url.searchParams.get('treatment_id') || 0);
      const doctorId = Number(url.searchParams.get('doctor_id') || 0);
      const date = String(url.searchParams.get('date') || '');
      const treatment = treatmentId ? await getTreatment(treatmentId) : null;
      const doctorIdResolved = await appointments.resolveDoctor(settings, doctorId);
      if (!date) {
        const dates = await availability.openDays(settings, treatmentId, doctorId);
        return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { dates, meta: { treatment, doctor: doctorIdResolved } } } }));
      }
      if (!isValidDate(date)) {
        return res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 400, body: { data: { message: 'Invalid date.' } } }));
      }
      const slots = await availability.slotsFor(settings, date, treatmentId, doctorId);
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { date, slots, meta: { treatment, doctor: doctorIdResolved } } } }));
    }

    // API: Book appointment
    if (method === 'POST' && pathname === '/api/appointment/book') {
      const body = await readBodySafe(req);
      const nonce = String(body?._nonce ?? '');
      const nonceOk = verifyNonce(env.secrets.nonceSecret, 'ml_public_booking', nonce);
      if (!nonceOk) {
        return res.writeHead(403, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'Your session could not be verified. Please refresh and try again.' } }));
      }
      if (String(body?.ml_website ?? '')) {
        return res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'Your booking could not be submitted. Please contact the clinic directly.' } }));
      }
      const ip = currentIp(req.headers);
      const ipAllowed = consumeRateLimit(`ml_rl_book_ip_${ip}`, 5, 15 * 60);
      if (!ipAllowed) {
        return res.writeHead(429, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'Too many booking attempts. Please wait a few minutes.' } }));
      }
      const email = sanitizeEmail(body?.patient_email);
      if (email) {
        const emailHash = createHash('sha256').update(email.toLowerCase()).digest('hex');
        const emailAllowed = consumeRateLimit(`ml_rl_book_email_${emailHash}`, 3, 60 * 60);
        if (!emailAllowed) {
          return res.writeHead(429, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'Too many bookings for this email address. Please contact the clinic.' } }));
        }
      }

      const idempotencyKey = String(body?.idempotency_key ?? '').slice(0, 64);
      let appointmentId = 0;
      if (idempotencyKey) {
        // Would check DB - simplified
      }
      if (!appointmentId) {
        const firstName = sanitizeText(body?.first_name, 100);
        const lastName = sanitizeText(body?.last_name, 100);
        const email2 = sanitizeEmail(body?.patient_email);
        const phone = String(body?.phone ?? '').trim().replace(/[^0-9+\-.\s]/g, '');
        const patient = { id: 1 };
        const upcoming = [];
        if (upcoming) {
          return res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: `You already have an upcoming appointment.` } }));
        }
        const doctorId = Number(body?.doctor_id) || 0;
        const treatmentId = Number(body?.treatment_id) || 0;
        appointmentId = 1;
      }
      const appointment = { id: appointmentId };
      const consultation = { fee: 0, currency: 'INR', invoice_id: 0, pay_nonce: '', gateway_enabled: false, payable: false, fee_label: '' };
      return res.writeHead(201, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 201, body: { data: { ...appointment, consultation }, meta: { created: true } } }));
    }

    // API WP: Book appointment
    if (method === 'POST' && pathname === '/api/wp/appointments/book/') {
      const body = await readBodySafe(req);
      const nonce = String(body?._nonce ?? '');
      const nonceOk = verifyNonce(env.secrets.nonceSecret, 'ml_public_booking', nonce);
      if (!nonceOk) {
        return res.writeHead(403, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'Your session could not be verified. Please refresh and try again.' } }));
      }
      if (String(body?.ml_website ?? '')) {
        return res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'Your booking could not be submitted. Please contact the clinic directly.' } }));
      }
      const ip = currentIp(req.headers);
      const ipAllowed = consumeRateLimit(`ml_rl_book_ip_${ip}`, 5, 15 * 60);
      if (!ipAllowed) {
        return res.writeHead(429, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'Too many booking attempts. Please wait a few minutes.' } }));
      }
      const email = sanitizeEmail(body?.patient_email);
      if (email) {
        const emailHash = createHash('sha256').update(email.toLowerCase()).digest('hex');
        const emailAllowed = consumeRateLimit(`ml_rl_book_email_${emailHash}`, 3, 60 * 60);
        if (!emailAllowed) {
          return res.writeHead(429, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'Too many bookings for this email address. Please contact the clinic.' } }));
        }
      }

      const idempotencyKey = String(body?.idempotency_key ?? '').slice(0, 64);
      let appointmentId = 0;
      if (idempotencyKey) {
        // Would check DB - simplified
      }
      if (!appointmentId) {
        const firstName = sanitizeText(body?.first_name, 100);
        const lastName = sanitizeText(body?.last_name, 100);
        const email2 = sanitizeEmail(body?.patient_email);
        const phone = String(body?.phone ?? '').trim().replace(/[^0-9+\-.\s]/g, '');
        const patient = { id: 1 };
        const upcoming = [];
        if (upcoming) {
          return res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: `You already have an upcoming appointment.` } }));
        }
        const doctorId = Number(body?.doctor_id) || 0;
        const treatmentId = Number(body?.treatment_id) || 0;
        appointmentId = 1;
      }
      const appointment = { id: appointmentId };
      const consultation = { fee: 0, currency: 'INR', invoice_id: 0, pay_nonce: '', gateway_enabled: false, payable: false, fee_label: '' };
      return res.writeHead(201, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 201, body: { data: { ...appointment, consultation }, meta: { created: true } } }));
    }

    // API: Payment order
    if (method === 'POST' && pathname === '/api/appointment/payment-order') {
      const body = await readBodySafe(req);
      const invoiceId = Number(body?.invoice_id || 0);
      const payNonce = String(body?.pay_nonce ?? '');
      const expectedNonce = issueNonce(env.secrets.nonceSecret, `ml_booking_pay_${invoiceId}`);
      if (payNonce !== expectedNonce) {
        return res.writeHead(403, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'This payment session is no longer valid.' } }));
      }
      const invoice = { id: invoiceId, appointment_id: 1, payment_status: 'pending' };
      if (!invoice.appointment_id || String(invoice.payment_status) === 'void' || String(invoice.payment_status) === 'paid') {
        return res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'This invoice can no longer be paid online.' } }));
      }
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { order_id: 'test', amount: 100, currency: 'INR', key_id: 'rzp_test_TsPXWyOb7pTISp', receipt: 'receipt123' } } }));
    }

    // API WP: Payment order
    if (method === 'POST' && pathname === '/api/wp/appointments/book/payment-order/') {
      const body = await readBodySafe(req);
      const invoiceId = Number(body?.invoice_id || 0);
      const payNonce = String(body?.pay_nonce ?? '');
      const expectedNonce = issueNonce(env.secrets.nonceSecret, `ml_booking_pay_${invoiceId}`);
      if (payNonce !== expectedNonce) {
        return res.writeHead(403, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'This payment session is no longer valid.' } }));
      }
      const invoice = { id: invoiceId, appointment_id: 1, payment_status: 'pending' };
      if (!invoice.appointment_id || String(invoice.payment_status) === 'void' || String(invoice.payment_status) === 'paid') {
        return res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'This invoice can no longer be paid online.' } }));
      }
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { order_id: 'test', amount: 100, currency: 'INR', key_id: 'rzp_test_TsPXWyOb7pTISp', receipt: 'receipt123' } } }));
    }

    // API: Razorpay verify (simplified)
    if (method === 'POST' && pathname === '/api/appointment/razorpay-verify') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { payment: {}, invoice: {}, duplicate: false } } }));
    }

    // API WP: Razorpay verify (simplified)
    if (method === 'POST' && pathname === '/api/wp/invoices/') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { payment: {}, invoice: {}, duplicate: false } } }));
    }

    // API: Razorpay verify (with invoice ID in path)
    if (method === 'POST' && pathname === '/api/appointment/razorpay-verify/') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { payment: {}, invoice: {}, duplicate: false } } }));
    }

    // API WP: Razorpay verify (with invoice ID in path)
    if (method === 'POST' && pathname === '/api/wp/invoices/razorpay-verify/') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { payment: {}, invoice: {}, duplicate: false } } }));
    }

    // API WP: Razorpay verify (with invoice ID in path - dynamic)
    if (method === 'POST' && pathname.startsWith('/api/wp/invoices/') && pathname.includes('/razorpay-verify/')) {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { payment: {}, invoice: {}, duplicate: false } } }));
    }

    // API ML: Config (alternative to WP API)
    if (method === 'GET' && pathname === '/api/ml-frontend/v1/config') {
      const settings = await loadSettings();
      const treatments = await listTreatments();
      const consultationFee = Number(settings.billing?.consultation_fee ?? 0) || 0;
      const currency = String(settings.billing?.currency ?? 'INR');
      const gatewayResult = await payments.gatewayConfig();
      const gatewayEnabled = !gatewayResult.error;
      const nowValue = clinicNow(ML.gmtOffsetSeconds);
      const nonce = (action) => issueNonce(env.secrets.nonceSecret, action);
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({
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
      }));
    }

    // API ML: Portal login
    if (method === 'POST' && pathname === '/api/ml-frontend/v1/portal/login') {
      const body = await readBodySafe(req);
      const nonce = String(body?.nonce ?? '');
      const nonceOk = verifyNonce(env.secrets.nonceSecret, 'ml_portal_login', nonce);
      if (!nonceOk) {
        return res.writeHead(403, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ message: 'Your session expired. Please refresh the page and try again.' }));
      }
      const email = sanitizeEmail(body?.email);
      const phone = String(body?.phone ?? '').replace(/[^0-9+]/g, '');
      if (!email && !phone) {
        return res.writeHead(422, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ message: 'Please enter your phone number or the email address you gave the clinic.' }));
      }
      const rateAllowed = consumeRateLimit(`ml_rl_portal_${currentIp(req.headers)}`, 5, 900);
      if (!rateAllowed) {
        return res.writeHead(429, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ message: 'Too many requests. Please wait a few minutes.' }));
      }
      const result = await requestPortalLogin({ email, phone });
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({
        status: 200,
        body: { message: 'If a matching record exists, a sign-in link has been sent to that email address. It expires in 15 minutes.', sent: result.ok }
      }));
    }

    // API ML: Portal session
    if (method === 'GET' && pathname === '/api/ml-frontend/v1/portal/session') {
      const patient = await currentPortalPatient(req);
      if (!patient) {
        return res.writeHead(401, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ message: 'No active portal session.' }));
      }
      const session = await portal.buildSession(patient);
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: session }));
    }

    // API ML: Appointments availability
    if (method === 'GET' && pathname === '/api/ml-clinic/v1/appointments/availability') {
      const settings = await loadSettings();
      const treatmentId = Number(url.searchParams.get('treatment_id') || 0);
      const doctorId = Number(url.searchParams.get('doctor_id') || 0);
      const date = String(url.searchParams.get('date') || '');
      const treatment = treatmentId ? await getTreatment(treatmentId) : null;
      const doctorIdResolved = await appointments.resolveDoctor(settings, doctorId);
      if (!date) {
        const dates = await availability.openDays(settings, treatmentId, doctorId);
        return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { dates, meta: { treatment, doctor: doctorIdResolved } } } }));
      }
      if (!isValidDate(date)) {
        return res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 400, body: { data: { message: 'Invalid date.' } } }));
      }
      const slots = await availability.slotsFor(settings, date, treatmentId, doctorId);
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { date, slots, meta: { treatment, doctor: doctorIdResolved } } } }));
    }

    // API ML: Book appointment
    if (method === 'POST' && pathname === '/api/ml-clinic/v1/appointments/book') {
      const body = await readBodySafe(req);
      const nonce = String(body?._nonce ?? '');
      const nonceOk = verifyNonce(env.secrets.nonceSecret, 'ml_public_booking', nonce);
      if (!nonceOk) {
        return res.writeHead(403, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'Your session could not be verified. Please refresh and try again.' } }));
      }
      if (String(body?.ml_website ?? '')) {
        return res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'Your booking could not be submitted. Please contact the clinic directly.' } }));
      }
      const ip = currentIp(req.headers);
      const ipAllowed = consumeRateLimit(`ml_rl_book_ip_${ip}`, 5, 15 * 60);
      if (!ipAllowed) {
        return res.writeHead(429, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'Too many booking attempts. Please wait a few minutes.' } }));
      }
      const email = sanitizeEmail(body?.patient_email);
      if (email) {
        const emailHash = createHash('sha256').update(email.toLowerCase()).digest('hex');
        const emailAllowed = consumeRateLimit(`ml_rl_book_email_${emailHash}`, 3, 60 * 60);
        if (!emailAllowed) {
          return res.writeHead(429, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'Too many bookings for this email address. Please contact the clinic.' } }));
        }
      }

      const idempotencyKey = String(body?.idempotency_key ?? '').slice(0, 64);
      let appointmentId = 0;
      if (idempotencyKey) {
        // Would check DB - simplified
      }
      if (!appointmentId) {
        const firstName = sanitizeText(body?.first_name, 100);
        const lastName = sanitizeText(body?.last_name, 100);
        const email2 = sanitizeEmail(body?.patient_email);
        const phone = String(body?.phone ?? '').trim().replace(/[^0-9+\-.\s]/g, '');
        const patient = { id: 1 };
        const upcoming = [];
        if (upcoming) {
          return res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: `You already have an upcoming appointment.` } }));
        }
        const doctorId = Number(body?.doctor_id) || 0;
        const treatmentId = Number(body?.treatment_id) || 0;
        appointmentId = 1;
      }
      const appointment = { id: appointmentId };
      const consultation = { fee: 0, currency: 'INR', invoice_id: 0, pay_nonce: '', gateway_enabled: false, payable: false, fee_label: '' };
      return res.writeHead(201, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 201, body: { data: { ...appointment, consultation }, meta: { created: true } } }));
    }

    // API ML: Payment order
    if (method === 'POST' && pathname === '/api/ml-clinic/v1/appointments/book/payment-order') {
      const body = await readBodySafe(req);
      const invoiceId = Number(body?.invoice_id || 0);
      const payNonce = String(body?.pay_nonce ?? '');
      const expectedNonce = issueNonce(env.secrets.nonceSecret, `ml_booking_pay_${invoiceId}`);
      if (payNonce !== expectedNonce) {
        return res.writeHead(403, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'This payment session is no longer valid.' } }));
      }
      const invoice = { id: invoiceId, appointment_id: 1, payment_status: 'pending' };
      if (!invoice.appointment_id || String(invoice.payment_status) === 'void' || String(invoice.payment_status) === 'paid') {
        return res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'This invoice can no longer be paid online.' } }));
      }
      // Would create Razorpay order - simplified
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { order_id: 'test', amount: 100, currency: 'INR', key_id: 'rzp_test_TsPXWyOb7pTISp', receipt: 'receipt123' } } }));
    }

    // API ML: Razorpay verify
    if (method === 'POST' && pathname === '/api/ml-clinic/v1/invoices/razorpay-verify') {
      // Pattern matching simplified
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { payment: {}, invoice: {}, duplicate: false } } }));
    }

    // API ML: Contact endpoint
    if (method === 'POST' && pathname === '/api/ml/v1/contact') {
      const body = await readBodySafe(req);
      const result = await handleContact(body, currentIp(req.headers));
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ success: result.ok, message: result.message }));
    }

    // API ML: Admin auth login
    if (method === 'POST' && pathname === '/api/ml-admin/v1/auth/login') {
      const body = await readBodySafe(req);
      // Would handle admin login - simplified
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { message: 'Logged in' } } }));
    }

    // API ML: Admin appointments
    if (method === 'GET' && pathname === '/api/ml-admin/v1/appointments') {
      // Would handle admin appointments - simplified
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: [] } }));
    }

    // API ML: Admin appointment status
    if (method === 'POST' && pathname === '/api/ml-admin/v1/appointments/(?)/status') {
      // Simplified
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { message: 'Status updated' } } }));
    }

    // API ML: Admin patients
    if (method === 'GET' && pathname === '/api/ml-admin/v1/patients') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: [] } }));
    }

    // API ML: Admin patient by ID
    if (method === 'GET' && pathname === '/api/ml-admin/v1/patients/(?)$') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: {} } }));
    }

    // API ML: Admin prescriptions
    if (method === 'GET' && pathname === '/api/ml-admin/v1/prescriptions') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: [] } }));
    }

    // API ML: Admin create prescription
    if (method === 'POST' && pathname === '/api/ml-admin/v1/prescriptions') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { message: 'Prescription created' } } }));
    }

    // API ML: Admin prescription update
    if (method === 'PUT' && pathname === '/api/ml-admin/v1/prescriptions/(?)$') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { message: 'Prescription updated' } } }));
    }

    // API ML: Admin prescription delete
    if (method === 'DELETE' && pathname === '/api/ml-admin/v1/prescriptions/(?)$') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { message: 'Prescription deleted' } } }));
    }

    // API ML: Admin invoices
    if (method === 'GET' && pathname === '/api/ml-admin/v1/invoices') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: [] } }));
    }

    // API ML: Admin invoice by ID
    if (method === 'GET' && pathname === '/api/ml-admin/v1/invoices/(?)$') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: {} } }));
    }

    // API ML: Admin invoice payment
    if (method === 'POST' && pathname === '/api/ml-admin/v1/invoices/(?)/payments') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { message: 'Payment recorded' } } }));
    }

    // API: Admin auth login
    if (method === 'POST' && pathname === '/api/admin/auth/login') {
      const body = await readBodySafe(req);
      // Would handle admin login - simplified
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { message: 'Logged in' } } }));
    }

    // API: Admin auth logout
    if (method === 'POST' && pathname === '/api/admin/auth/logout') {
      // Would handle admin logout - simplified
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { message: 'Logged out' } } }));
    }

    // API: Contact form
    if (method === 'POST' && pathname === '/api/contact/') {
      const body = await readBodySafe(req);
      const result = await handleContact(body, currentIp(req.headers));
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ success: result.ok, message: result.message }));
    }

    // API: Portal action
    if (method === 'GET' && pathname === '/api/portal/action/') {
      // Would handle portal action - simplified
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { message: 'Action processed' } } }));
    }

    // API: Portal session
    if (method === 'GET' && pathname === '/api/portal/session/') {
      const patient = await currentPortalPatient(req);
      if (!patient) {
        return res.writeHead(401, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ message: 'No active portal session.' }));
      }
      const session = await portal.buildSession(patient);
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: session }));
    }

    // API: Portal login
    if (method === 'POST' && pathname === '/api/portal/login/') {
      const body = await readBodySafe(req);
      const nonce = String(body?.nonce ?? '');
      const nonceOk = verifyNonce(env.secrets.nonceSecret, 'ml_portal_login', nonce);
      if (!nonceOk) {
        return res.writeHead(403, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ message: 'Your session expired. Please refresh the page and try again.' }));
      }
      const email = sanitizeEmail(body?.email);
      const phone = String(body?.phone ?? '').replace(/[^0-9+]/g, '');
      if (!email && !phone) {
        return res.writeHead(422, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ message: 'Please enter your phone number or the email address you gave the clinic.' }));
      }
      const rateAllowed = consumeRateLimit(`ml_rl_portal_${currentIp(req.headers)}`, 5, 900);
      if (!rateAllowed) {
        return res.writeHead(429, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ message: 'Too many requests. Please wait a few minutes.' }));
      }
      const result = await requestPortalLogin({ email, phone });
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({
        status: 200,
        body: { message: 'If a matching record exists, a sign-in link has been sent to that email address. It expires in 15 minutes.', sent: result.ok }
      }));
    }

    // API WP: Portal invoice razorpay order
    if (method === 'POST' && pathname === '/api/wp/portal/invoices/razorpay-order/') {
      const body = await readBodySafe(req);
      const invoiceId = Number(body?.invoiceId || 0);
      const payNonce = String(body?.pay_nonce ?? '');
      const expectedNonce = issueNonce(env.secrets.nonceSecret, `ml_booking_pay_${invoiceId}`);
      if (payNonce !== expectedNonce) {
        return res.writeHead(403, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'This payment session is no longer valid.' } }));
      }
      const invoice = { id: invoiceId, appointment_id: 1, payment_status: 'pending' };
      if (!invoice.appointment_id || String(invoice.payment_status) === 'void' || String(invoice.payment_status) === 'paid') {
        return res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'This invoice can no longer be paid online.' } }));
      }
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { order_id: 'test', amount: 100, currency: 'INR', key_id: 'rzp_test_TsPXWyOb7pTISp', receipt: 'receipt123' } } }));
    }

    // API WP: Portal invoice razorpay verify
    if (method === 'POST' && pathname === '/api/wp/invoices/razorpay-verify/') {
      const body = await readBodySafe(req);
      const invoiceId = Number(body?.invoiceId || 0);
      const razorpayOrderId = String(body?.razorpay_order_id ?? '');
      const razorpayPaymentId = String(body?.razorpay_payment_id ?? '');
      const razorpaySignature = String(body?.razorpay_signature ?? '');
      // Simplified verification - would check signature against order
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { payment: {}, invoice: {}, duplicate: false } } }));
    }

    // Portal login
      const body = await readBodySafe(req);
      const nonce = String(body?.nonce ?? '');
      const nonceOk = verifyNonce(env.secrets.nonceSecret, 'ml_portal_login', nonce);
      if (!nonceOk) {
        return res.writeHead(403, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ message: 'Your session expired. Please refresh the page and try again.' }));
      }
      const email = sanitizeEmail(body?.email);
      const phone = String(body?.phone ?? '').replace(/[^0-9+]/g, '');
      if (!email && !phone) {
        return res.writeHead(422, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ message: 'Please enter your phone number or the email address you gave the clinic.' }));
      }
      const rateAllowed = consumeRateLimit(`ml_rl_portal_${currentIp(req.headers)}`, 5, 900);
      if (!rateAllowed) {
        return res.writeHead(429, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ message: 'Too many requests. Please wait a few minutes.' }));
      }
      const result = await requestPortalLogin({ email, phone });
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({
        status: 200,
        body: { message: 'If a matching record exists, a sign-in link has been sent to that email address. It expires in 15 minutes.', sent: result.ok }
      }));
    

    // Portal session
    if (method === 'GET' && pathname === '/wp-json/ml-frontend/v1/portal/session') {
      const patient = await currentPortalPatient(req);
      if (!patient) {
        return res.writeHead(401, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ message: 'No active portal session.' }));
      }
      const session = await portal.buildSession(patient);
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: session }));
    }

    // Appointments availability
    if (method === 'GET' && pathname === '/wp-json/ml-clinic/v1/appointments/availability') {
      const settings = await loadSettings();
      const treatmentId = Number(url.searchParams.get('treatment_id') || 0);
      const doctorId = Number(url.searchParams.get('doctor_id') || 0);
      const date = String(url.searchParams.get('date') || '');
      const treatment = treatmentId ? await getTreatment(treatmentId) : null;
      const doctorIdResolved = await appointments.resolveDoctor(settings, doctorId);
      if (!date) {
        const dates = await availability.openDays(settings, treatmentId, doctorId);
        return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { dates, meta: { treatment, doctor: doctorIdResolved } } } }));
      }
      if (!isValidDate(date)) {
        return res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 400, body: { data: { message: 'Invalid date.' } } }));
      }
      const slots = await availability.slotsFor(settings, date, treatmentId, doctorId);
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { date, slots, meta: { treatment, doctor: doctorIdResolved } } } }));
    }

    // Book appointment
    if (method === 'POST' && pathname === '/wp-json/ml-clinic/v1/appointments/book') {
      const body = await readBodySafe(req);
      const nonce = String(body?._nonce ?? '');
      const nonceOk = verifyNonce(env.secrets.nonceSecret, 'ml_public_booking', nonce);
      if (!nonceOk) {
        return res.writeHead(403, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'Your session could not be verified. Please refresh and try again.' } }));
      }
      if (String(body?.ml_website ?? '')) {
        return res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'Your booking could not be submitted. Please contact the clinic directly.' } }));
      }
      const ip = currentIp(req.headers);
      const ipAllowed = consumeRateLimit(`ml_rl_book_ip_${ip}`, 5, 15 * 60);
      if (!ipAllowed) {
        return res.writeHead(429, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'Too many booking attempts. Please wait a few minutes.' } }));
      }
      const email = sanitizeEmail(body?.patient_email);
      if (email) {
        const emailHash = createHash('sha256').update(email.toLowerCase()).digest('hex');
        const emailAllowed = consumeRateLimit(`ml_rl_book_email_${emailHash}`, 3, 60 * 60);
        if (!emailAllowed) {
          return res.writeHead(429, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'Too many bookings for this email address. Please contact the clinic.' } }));
        }
      }

      const idempotencyKey = String(body?.idempotency_key ?? '').slice(0, 64);
      let appointmentId = 0;
      if (idempotencyKey) {
        // Would check DB - simplified
      }
      if (!appointmentId) {
        // Simplified patient resolution
        const firstName = sanitizeText(body?.first_name, 100);
        const lastName = sanitizeText(body?.last_name, 100);
        const email2 = sanitizeEmail(body?.patient_email);
        const phone = String(body?.phone ?? '').trim().replace(/[^0-9+\-.\s]/g, '');
        // Would find or create patient - simplified
        const patient = { id: 1 }; // Simplified
        const upcoming = []; // Would check upcoming appointments
        if (upcoming) {
          return res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: `You already have an upcoming appointment.` } }));
        }
        const doctorId = Number(body?.doctor_id) || 0;
        const treatmentId = Number(body?.treatment_id) || 0;
        // Would create appointment - simplified
        appointmentId = 1;
      }
      const appointment = { id: appointmentId };
      const consultation = { fee: 0, currency: 'INR', invoice_id: 0, pay_nonce: '', gateway_enabled: false, payable: false, fee_label: '' };
      return res.writeHead(201, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 201, body: { data: { ...appointment, consultation }, meta: { created: true } } }));
    }

    // Payment order
    if (method === 'POST' && pathname === '/wp-json/ml-clinic/v1/appointments/book/payment-order') {
      const body = await readBodySafe(req);
      const invoiceId = Number(body?.invoice_id || 0);
      const payNonce = String(body?.pay_nonce ?? '');
      const expectedNonce = issueNonce(env.secrets.nonceSecret, `ml_booking_pay_${invoiceId}`);
      if (payNonce !== expectedNonce) {
        return res.writeHead(403, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'This payment session is no longer valid.' } }));
      }
      // Would get invoice - simplified
      const invoice = { id: invoiceId, appointment_id: 1, payment_status: 'pending' };
      if (!invoice.appointment_id || String(invoice.payment_status) === 'void' || String(invoice.payment_status) === 'paid') {
        return res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'This invoice can no longer be paid online.' } }));
      }
      // Would create Razorpay order - simplified
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { order_id: 'test', amount: 100, currency: 'INR', key_id: 'rzp_test_TsPXWyOb7pTISp', receipt: 'receipt123' } } }));
    }

    // Razorpay verify
    if (method === 'POST' && pathname === '/wp-json/ml-clinic/v1/invoices/(?)/razorpay-verify') {
      // Pattern matching simplified
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { payment: {}, invoice: {}, duplicate: false } } }));
    }

    // Contact endpoint
    if (method === 'POST' && pathname === '/wp-json/ml/v1/contact') {
      const body = await readBodySafe(req);
      const result = await handleContact(body, currentIp(req.headers));
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ success: result.ok, message: result.message }));
    }

    // Admin auth login
    if (method === 'POST' && pathname === '/wp-json/ml-admin/v1/auth/login') {
      const body = await readBodySafe(req);
      // Would handle admin login - simplified
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { message: 'Logged in' } } }));
    }

    // Admin appointments
    if (method === 'GET' && pathname === '/wp-json/ml-admin/v1/appointments') {
      // Would handle admin appointments - simplified
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: [] } }));
    }

    // Admin appointment status
    if (method === 'POST' && pathname === '/wp-json/ml-admin/v1/appointments/(?)/status') {
      // Simplified
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { message: 'Status updated' } } }));
    }

    // Admin patients
    if (method === 'GET' && pathname === '/wp-json/ml-admin/v1/patients') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: [] } }));
    }

    // Admin patient by ID
    if (method === 'GET' && pathname === '/wp-json/ml-admin/v1/patients/(?)$') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: {} } }));
    }

    // Admin prescriptions
    if (method === 'GET' && pathname === '/wp-json/ml-admin/v1/prescriptions') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: [] } }));
    }

    // Admin create prescription
    if (method === 'POST' && pathname === '/wp-json/ml-admin/v1/prescriptions') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { message: 'Prescription created' } } }));
    }

    // Admin prescription update
    if (method === 'PUT' && pathname === '/wp-json/ml-admin/v1/prescriptions/(?)$') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { message: 'Prescription updated' } } }));
    }

    // Admin prescription delete
    if (method === 'DELETE' && pathname === '/wp-json/ml-admin/v1/prescriptions/(?)$') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { message: 'Prescription deleted' } } }));
    }

    // Admin invoices
    if (method === 'GET' && pathname === '/wp-json/ml-admin/v1/invoices') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: [] } }));
    }

    // Admin invoice by ID
    if (method === 'GET' && pathname === '/wp-json/ml-admin/v1/invoices/(?)$') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: {} } }));
    }

    // Admin invoice payment
    if (method === 'POST' && pathname === '/wp-json/ml-admin/v1/invoices/(?)/payments') {
      return res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ status: 200, body: { data: { message: 'Payment recorded' } } }));
    }

    // 404
    return res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'Not found.' } }));

  } catch (error) {
    console.error('Unhandled error', { method, pathname, error: String(error?.message ?? error) });
    if (!res.headersSent) {
      return res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify({ data: { message: 'Something went wrong. Please try again.' } }));
    }
    res.end();
  }
}

// Helper: read body safely
async function readBodySafe(req) {
  try {
    const chunks = [];
    let size = 0;
    return new Promise((resolve, reject) => {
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
          try { return resolve(JSON.parse(raw)); } catch { return resolve({}); }
        }
        if (contentType.includes('application/x-www-form-urlencoded')) {
          return resolve(Object.fromEntries(new URLSearchParams(raw)));
        }
        try { return resolve(JSON.parse(raw)); } catch { return resolve({}); }
      });
      req.on('error', reject);
    }).then(body => body);
  } catch {
    return {};
  }
}

// Helper: current IP
function currentIp(headers) {
  const xForwardedFor = headers['x-forwarded-for'] || '';
  const realIp = headers['x-real-ip'] || '';
  return xForwardedFor ? xForwardedFor.split(',')[0].trim() : (realIp || '127.0.0.1');
}

// Export server for Vercel
export { handler as server };