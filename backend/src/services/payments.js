import { createHmac, timingSafeEqual } from 'node:crypto';
import { one, query } from '../db.js';
import { getSetting, loadSettings } from './settings.js';
import { env, ML } from '../env.js';
import { audit } from './patients.js';

export const PAYMENT_METHODS = ['cash', 'card', 'upi', 'bank_transfer', 'razorpay', 'other'];
export const PAYMENT_STATUSES = ['pending', 'completed', 'failed', 'refunded'];

export async function gatewayConfig() {
  const razorpay = env.razorpay();
  if (razorpay.keyId || razorpay.keySecret) {
    if (razorpay.mode === 'off') {
      return { error: { code: 'ml_razorpay_disabled', message: 'Razorpay is disabled by RAZORPAY_MODE=off.' } };
    }
    if (!razorpay.configured) {
      return { error: { code: 'ml_razorpay_config', message: 'Both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are required.' } };
    }
    return { gateway: { mode: razorpay.mode, keyId: razorpay.keyId, keySecret: razorpay.keySecret } };
  }
  const settings = await loadSettings();
  const rz = settings.billing?.razorpay ?? {};
  const mode = String(rz.mode ?? 'off');
  if (mode !== 'test' && mode !== 'live') {
    return { error: { code: 'ml_razorpay_disabled', message: 'Razorpay is not enabled. Enable it in settings first.' } };
  }
  if (!rz.keyId || !rz.keySecret) {
    return { error: { code: 'ml_razorpay_config', message: 'Razorpay key ID and secret are required.' } };
  }
  return { gateway: { mode, keyId: rz.keyId, keySecret: rz.keySecret } };
}

export async function getPayment(id) {
  const rows = await query('SELECT * FROM wp_ml_payments WHERE id = ? LIMIT 1', [Number(id) || 0]);
  return rows[0] ?? null;
}

export async function createRazorpayOrder(invoiceId, enforceAccess = true) {
  const invoice = await one('SELECT * FROM wp_ml_invoices WHERE id = ?', [Number(invoiceId) || 0]);
  if (!invoice) {
    return { error: { code: 'ml_invoice_not_found', message: 'Invoice not found.' } };
  }
  const access = enforceAccess ? await patientOwnsInvoice(invoice) : true;
  if (!access) {
    return { error: { code: 'ml_payment_forbidden', message: 'You are not allowed to do this.' } };
  }
  const gatewayResult = await gatewayConfig();
  if (gatewayResult.error) return { error: gatewayResult.error };
  const gateway = gatewayResult.gateway;
  const balance = Number(invoice.balance_amount ?? 0);
  if (balance <= 0.005) {
    return { error: { code: 'ml_payment_none', message: 'This invoice has no outstanding balance.' } };
  }
  const amountPaise = Math.round(balance * 100);
  if (amountPaise < 100) {
    return { error: { code: 'ml_razorpay_min_amount', message: 'Razorpay requires a minimum amount of 100 paise (1.00).' } };
  }
  const settings = await loadSettings();
  const currency = String(getSetting(settings, 'billing.currency', 'INR') || 'INR').toUpperCase();

  const auth = Buffer.from(`${gateway.keyId}:${gateway.keySecret}`).toString('base64');
  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency,
      receipt: String(invoice.invoice_number ?? '').slice(0, 40),
      notes: { invoice_id: Number(invoiceId), patient: String(invoice.patient_id) },
      payment_capture: 1,
    }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const description = body?.error?.description ?? 'Razorpay could not create the order.';
    const statusCode = response.status === 401 || response.status === 403 ? 401 : 500;
    const errorCode = response.status === 401 || response.status === 403 ? 'ml_razorpay_auth' : 'ml_razorpay_order';
    const message = response.status === 401 || response.status === 403 ? 'Razorpay authentication failed. Check the API credentials.' : description;
    return { error: { code: errorCode, message, status: statusCode } };
  }
  const order = await response.json();
  const nowValue = new Date();
  const insert = await query(
    `INSERT INTO wp_ml_payments (invoice_id, patient_id, amount, payment_method, gateway, gateway_order_id, payment_status, payment_date, created_at, updated_at) VALUES (?, ?, ?, 'razorpay', 'razorpay', ?, 'pending', ?, ?, ?)`,
    [Number(invoiceId), Number(invoice.patient_id), Math.round(balance * 100) / 100, String(order.id), nowValue, nowValue, nowValue],
  );
  const paymentId = insert.insertId;
  const payment = await getPayment(paymentId);
  return { order: { order_id: String(order.id), amount: Math.round(balance * 100) / 100, currency, keyId: gateway.keyId, receipt: String(invoice.invoice_number ?? '') }, payment };
}

export async function verifyRazorpayPayment(invoiceId, input) {
  const invoice = await one('SELECT * FROM wp_ml_invoices WHERE id = ?', [Number(invoiceId) || 0]);
  if (!invoice) {
    return { error: { code: 'ml_invoice_not_found', message: 'Invoice not found.' } };
  }
  const gatewayResult = await gatewayConfig();
  if (gatewayResult.error) return { error: gatewayResult.error };
  const gateway = gatewayResult.gateway;
  const orderId = String(input?.razorpay_order_id ?? '');
  const paymentId = String(input?.razorpay_payment_id ?? '');
  const signature = String(input?.razorpay_signature ?? '');
  if (!orderId || !paymentId || !signature) {
    return { error: { code: 'ml_razorpay_payload', message: 'Incomplete Razorpay callback.' } };
  }
  const expectedSignature = createHmac('sha256', gateway.keySecret).update(`${orderId}|${paymentId}`).digest('hex');
  const providedBuf = Buffer.from(signature);
  const computedBuf = Buffer.from(expectedSignature);
  const signatureOk = providedBuf.length === computedBuf.length && timingSafeEqual(providedBuf, computedBuf);
  if (!signatureOk) {
    return { error: { code: 'ml_razorpay_signature', message: 'Razorpay signature verification failed.' } };
  }
  const completed = await query("SELECT COUNT(*) AS c FROM wp_ml_payments WHERE gateway_payment_id = ? AND payment_status = 'completed'", [paymentId]);
  if (Number(completed[0]?.c ?? 0) > 0) {
    const payment = await query("SELECT * FROM wp_ml_payments WHERE gateway_payment_id = ? AND payment_status = 'completed' ORDER BY id DESC LIMIT 1", [paymentId]);
    const paymentRow = payment[0];
    const invoiceAfter = await one('SELECT * FROM wp_ml_invoices WHERE id = ?', [Number(invoiceId)]);
    return { duplicate: true, payment: paymentRow, invoice: invoiceAfter };
  }
  const pendingRows = await query(
    `SELECT * FROM wp_ml_payments WHERE invoice_id = ? AND gateway = 'razorpay' AND gateway_order_id = ? AND payment_status = 'pending' ORDER BY id DESC LIMIT 1`,
    [Number(invoiceId), orderId],
  );
  const payment = pendingRows[0];
  if (!payment) {
    return { error: { code: 'ml_razorpay_order_match', message: 'No pending Razorpay order matches this invoice.' } };
  }
  const expectedAmount = Math.round(Number(payment.amount ?? 0) * 100);
  const captured = Number(input?.captured_amount ?? 0);
  if (captured > 0 && captured !== expectedAmount) {
    return { error: { code: 'ml_razorpay_amount', message: 'Captured amount does not match the order.' } };
  }
  const capturedCurrency = String(input?.captured_currency ?? '');
  const expectedCurrency = String((await loadSettings()).billing?.currency ?? 'INR');
  if (capturedCurrency && capturedCurrency !== expectedCurrency) {
    return { error: { code: 'ml_razorpay_currency', message: 'Captured currency does not match the order.' } };
  }
  await query(
    `UPDATE wp_ml_payments SET payment_status = 'completed', gateway_payment_id = ?, gateway_signature = ?, transaction_id = ?, payment_date = ? WHERE id = ?`,
    [paymentId, signature, paymentId, new Date(), Number(payment.id)],
  );
  const invoiceAfter = await one('SELECT * FROM wp_ml_invoices WHERE id = ?', [Number(invoiceId)]);
  const recalculated = await recalc(Number(invoiceId));
  await audit('payment_completed_razorpay', 'payment', Number(payment.id), `Razorpay payment completed for invoice ${invoiceAfter?.invoice_number ?? ''}`);
  const paymentAfter = await getPayment(Number(payment.id));
  return { payment: paymentAfter, invoice: recalculated, duplicate: false };
}

async function patientOwnsInvoice(invoice) {
  const rows = await query('SELECT id FROM wp_ml_patients WHERE id = ? AND status = ?', [Number(invoice.patient_id), 'active']);
  return rows.length > 0;
}

export async function recalcInvoice(id) {
  const invoice = await one('SELECT * FROM wp_ml_invoices WHERE id = ?', [Number(id)]);
  if (!invoice) return null;
  const rows = await query('SELECT COALESCE(SUM(amount), 0) AS total FROM wp_ml_payments WHERE invoice_id = ? AND payment_status = ?', [Number(id), 'completed']);
  const paid = Number(rows[0]?.total ?? 0);
  const total = Number(invoice.total ?? 0);
  const balance = Math.round(Math.max(0, total - paid) * 100) / 100;
  const status = balance <= 0.005 ? 'paid' : paid > 0 ? 'partial' : 'unpaid';
  await query('UPDATE wp_ml_invoices SET paid_amount = ?, balance_amount = ?, payment_status = ?, updated_at = ? WHERE id = ?', [
    Math.round(paid * 100) / 100,
    balance,
    status,
    new Date(),
    Number(id),
  ]);
  return one('SELECT * FROM wp_ml_invoices WHERE id = ?', [Number(id)]);
}
