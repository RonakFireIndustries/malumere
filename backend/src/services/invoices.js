import { one, query } from '../db.js';
import { getSetting, loadSettings } from './settings.js';
import { audit } from './patients.js';

export const INVOICE_STATUSES = ['unpaid', 'partial', 'paid', 'void'];

export async function getInvoice(id) {
  const rows = await query('SELECT * FROM wp_ml_invoices WHERE id = ? LIMIT 1', [Number(id) || 0]);
  return rows[0] ?? null;
}

export async function listInvoices(args = {}) {
  const page = Math.max(1, Number(args.page) || 1);
  const perPage = Math.min(100, Math.max(1, Number(args.perPage) || 20));
  const patientId = Number(args.patientId) || 0;
  const status = String(args.status ?? '');
  const from = String(args.from ?? '');
  const to = String(args.to ?? '');
  const search = String(args.search ?? '');

  const where = [];
  const params = [];
  if (patientId) {
    where.push('i.patient_id = ?');
    params.push(patientId);
  }
  if (status && INVOICE_STATUSES.includes(status)) {
    where.push('i.payment_status = ?');
    params.push(status);
  }
  if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) {
    where.push('i.invoice_date >= ?');
    params.push(from);
  }
  if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
    where.push('i.invoice_date <= ?');
    params.push(to);
  }
  if (search) {
    where.push('(p.first_name LIKE ? OR p.last_name LIKE ? OR p.patient_uid LIKE ? OR i.invoice_number LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  const whereSql = where.length ? ` WHERE ${where.join(' AND ')}` : ' WHERE 1=1';
  const countRows = await query(`SELECT COUNT(*) AS c FROM wp_ml_invoices i JOIN wp_ml_patients p ON p.id = i.patient_id${whereSql}`, params);
  const total = Number(countRows[0]?.c ?? 0);
  const items = await query(
    `SELECT i.*, p.first_name AS p_first_name, p.last_name AS p_last_name, p.patient_uid AS p_uid
     FROM wp_ml_invoices i JOIN wp_ml_patients p ON p.id = i.patient_id${whereSql}
     ORDER BY i.invoice_date DESC, i.id DESC LIMIT ? OFFSET ?`,
    [...params, perPage, (page - 1) * perPage],
  );
  return { items, total, pages: Math.max(1, Math.ceil(total / perPage)), page, perPage };
}

export async function itemsForInvoice(invoiceId) {
  const rows = await query('SELECT * FROM wp_ml_invoice_items WHERE invoice_id = ? ORDER BY id ASC', [Number(invoiceId) || 0]);
  return rows;
}

export async function findForAppointment(appointmentId, itemType = '') {
  const id = Number(appointmentId) || 0;
  if (!id) return null;
  const rows = await query(
    `SELECT i.id FROM wp_ml_invoices i WHERE i.appointment_id = ? ORDER BY i.id DESC LIMIT 1`,
    [id],
  );
  const invoiceId = Number(rows[0]?.id ?? 0);
  if (!invoiceId) return null;
  const invoice = await getInvoice(invoiceId);
  if (itemType) {
    const itemRows = await query('SELECT item_type FROM wp_ml_invoice_items WHERE invoice_id = ? LIMIT 1', [invoiceId]);
    const itemTypeFound = String(itemRows[0]?.item_type ?? '');
    if (itemTypeFound !== itemType) return null;
  }
  return invoice;
}

export async function findForPrescription(prescriptionId) {
  const id = Number(prescriptionId) || 0;
  if (!id) return null;
  const rows = await query('SELECT id FROM wp_ml_invoices WHERE prescription_id = ? ORDER BY id DESC LIMIT 1', [id]);
  const invoiceId = Number(rows[0]?.id ?? 0);
  if (!invoiceId) return null;
  return getInvoice(invoiceId);
}

export async function createInvoice(input) {
  const patientId = Number(input.patient_id) || 0;
  const patient = await one('SELECT id, patient_uid FROM wp_ml_patients WHERE id = ?', [patientId]);
  if (!patient) {
    return { error: { code: 'ml_invoice_patient', message: 'A valid patient is required.' } };
  }
  const items = Array.isArray(input.items) ? input.items : [];
  const validItems = [];
  for (const item of items) {
    const description = String(item?.description ?? '').trim();
    const quantity = Number(item?.quantity ?? 1);
    if (!description || !(quantity > 0)) continue;
    validItems.push({
      description,
      quantity,
      unit_price: Number(item?.unit_price ?? 0) || 0,
      discount: Number(item?.discount ?? 0) || 0,
      item_type: String(item?.item_type ?? 'consultation'),
      treatment_id: item?.treatment_id ? Number(item.treatment_id) : null,
    });
  }
  if (!validItems.length) {
    return { error: { code: 'ml_invoice_items', message: 'At least one line item with a description is required.' } };
  }
  const settings = await loadSettings();
  const taxRate = Number(getSetting(settings, 'billing.tax_enabled', 0)) ? Number(getSetting(settings, 'billing.tax_percent', 0)) : 0;
  let subtotal = 0;
  let totalDiscount = 0;
  let totalTax = 0;
  const lines = [];
  for (const item of validItems) {
    const lineFull = Math.round(item.unit_price * item.quantity * 100) / 100;
    const lineDisc = Math.min(lineFull, item.discount);
    const lineBase = lineFull - lineDisc;
    const lineTax = taxRate > 0 ? Math.round(lineBase * taxRate) / 100 : 0;
    const lineTotal = lineBase + lineTax;
    subtotal += lineFull;
    totalDiscount += lineDisc;
    totalTax += lineTax;
    lines.push({ ...item, discount: lineDisc, tax: lineTax, line_total: lineTotal });
  }
  const total = Math.round(subtotal - totalDiscount + totalTax * 100) / 100;

  const invoiceDate = /^\d{4}-\d{2}-\d{2}$/.test(String(input.invoice_date ?? '')) ? String(input.invoice_date) : new Date().toISOString().slice(0, 10);
  const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(String(input.due_date ?? '')) ? String(input.due_date) : null;
  const number = await allocateNumber();
  if (!number) {
    return { error: { code: 'ml_invoice_number', message: 'Could not allocate an invoice number. Please try again.' } };
  }

  const insert = await query(
    `INSERT INTO wp_ml_invoices (invoice_number, patient_id, appointment_id, visit_id, prescription_id, subtotal, discount, tax, total, paid_amount, balance_amount, payment_status, invoice_date, due_date, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)`,
    [
      number,
      patientId,
      input.appointment_id ? Number(input.appointment_id) : null,
      input.visit_id ? Number(input.visit_id) : null,
      input.prescription_id ? Number(input.prescription_id) : null,
      Math.round(subtotal * 100) / 100,
      Math.round(totalDiscount * 100) / 100,
      Math.round(totalTax * 100) / 100,
      Math.round(total * 100) / 100,
      Math.round(total * 100) / 100,
      total > 0.005 ? 'unpaid' : 'paid',
      invoiceDate,
      dueDate,
      new Date(),
      new Date(),
    ],
  );
  const invoiceId = insert.insertId;
  for (const line of lines) {
    await query(
      `INSERT INTO wp_ml_invoice_items (invoice_id, item_type, treatment_id, description, quantity, unit_price, discount, tax, line_total) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [invoiceId, line.item_type, line.treatment_id, line.description, Number(line.quantity), Number(line.unit_price), Number(line.discount), Number(line.tax), Number(line.line_total)],
    );
  }
  await audit('invoice_created', 'invoice', invoiceId, `Invoice ${number} created for patient ${patient.patient_uid}`);
  return { id: invoiceId };
}

export async function allocateNumber() {
  const settings = await loadSettings();
  const prefix = String(getSetting(settings, 'billing.invoice_prefix', 'ML-INV-') || 'ML-INV-');
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const rows = await query(`SELECT MAX(invoice_number) AS \`maxValue\` FROM wp_ml_invoices WHERE invoice_number LIKE ?`, [`${prefix}%`]);
    const maxValue = rows[0]?.maxValue;
    const seq = maxValue ? Number(String(maxValue).slice(prefix.length)) + 1 : 1;
    const candidate = `${prefix}${String(seq).padStart(6, '0')}`;
    const exists = await query('SELECT COUNT(*) AS c FROM wp_ml_invoices WHERE invoice_number = ?', [candidate]);
    if (Number(exists[0]?.c ?? 0) === 0) return candidate;
  }
  return null;
}

export async function recalc(invoiceId) {
  const invoice = await getInvoice(invoiceId);
  if (!invoice) return null;
  const rows = await query('SELECT COALESCE(SUM(amount), 0) AS total FROM wp_ml_payments WHERE invoice_id = ? AND payment_status = ?', [Number(invoiceId), 'completed']);
  const paid = Number(rows[0]?.total ?? 0);
  const total = Number(invoice.total ?? 0);
  const balance = Math.round(Math.max(0, total - paid) * 100) / 100;
  let status = 'unpaid';
  if (balance <= 0.005) {
    status = 'paid';
  } else if (paid > 0) {
    status = 'partial';
  }
  if (String(invoice.payment_status) === 'void') status = 'void';
  await query(
    'UPDATE wp_ml_invoices SET paid_amount = ?, balance_amount = ?, payment_status = ?, updated_at = ? WHERE id = ?',
    [Math.round(paid * 100) / 100, balance, status, new Date(), Number(invoiceId)],
  );
  return getInvoice(invoiceId);
}
