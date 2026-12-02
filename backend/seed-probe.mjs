import { one, query } from './src/db.js';

const tests = [
  "SELECT MAX(CAST(SUBSTRING(patient_uid, 8) AS UNSIGNED)) AS maxValue FROM wp_ml_patients",
  "SELECT MAX(CAST(SUBSTRING(booking_reference, 8) AS UNSIGNED)) AS maxValue FROM wp_ml_appointments",
  "SELECT MAX(CAST(SUBSTRING(invoice_number, 8) AS UNSIGNED)) AS maxValue FROM wp_ml_invoices",
];
for (const sql of tests) {
  try {
    const row = await one(sql);
    console.log('OK  ', sql, '=>', row);
  } catch (e) {
    console.log('ERR ', sql, '=>', String(e?.message ?? e).slice(0, 160));
  }
}
process.exit(0);
