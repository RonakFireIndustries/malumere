import { one, query } from './src/db.js';

const tests = [
  'SELECT 1 AS maxValue',
  'SELECT MAX(id) AS maxValue FROM wp_ml_patients',
  "SELECT MAX(CAST(SUBSTRING('ML-PT-000001' AS CHAR, 8) AS UNSIGNED)) AS maxValue FROM wp_ml_patients",
  "SELECT MAX(CAST(SUBSTRING('ML-PT-000001', 8) AS UNSIGNED)) AS maxValue FROM wp_ml_patients",
  'SELECT MAX(CAST(SUBSTRING(patient_uid, 8) AS UNSIGNED)) AS maxValue FROM wp_ml_patients LIMIT 1',
];

for (const sql of tests) {
  try {
    const row = await one(sql);
    console.log('OK  |', sql, '=>', row);
  } catch (e) {
    console.log('ERR |', sql, '=>', String(e?.message ?? e).slice(0, 200));
  }
}

try {
  const rows = await query('SELECT id, patient_uid, first_name FROM wp_ml_patients LIMIT 3');
  console.log('PATIENTS', JSON.stringify(rows));
} catch (e) {
  console.log('PATIENTS ERR', String(e?.message ?? e).slice(0, 200));
}

try {
  const rows = await query("SELECT id, booking_reference, patient_id, status FROM wp_ml_appointments LIMIT 5");
  console.log('APPTS', JSON.stringify(rows));
} catch (e) {
  console.log('APPTS ERR', String(e?.message ?? e).slice(0, 200));
}

process.exit(0);
