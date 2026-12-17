import { query } from './src/db.js';

for (const table of ['wp_ml_prescriptions', 'wp_ml_prescription_items', 'wp_ml_payments', 'wp_ml_invoices', 'wp_ml_invoice_items', 'wp_ml_appointments']) {
  try {
    const rows = await query(`DESCRIBE ${table}`);
    console.log(`\n=== ${table} ===`);
    for (const r of rows) console.log(`  ${r.Field} | ${r.Type} | ${r.Null} | ${r.Key} | ${r.Default ?? ''}`);
  } catch (e) {
    console.log(`${table} ERR`, String(e?.message ?? e).slice(0, 160));
  }
}
process.exit(0);
