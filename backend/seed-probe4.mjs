import { one } from './src/db.js';

const tests = [
  "SELECT MAX(CAST(SUBSTRING(patient_uid, 8) AS UNSIGNED)) AS `maxValue` FROM wp_ml_patients",
  "SELECT MAX(CAST(SUBSTRING(booking_reference, 8) AS UNSIGNED)) AS `maxValue` FROM wp_ml_appointments",
];

for (const sql of tests) {
  try {
    const row = await one(sql);
    console.log('OK  |', sql.slice(0, 60), '=>', row);
  } catch (e) {
    console.log('ERR |', sql.slice(0, 60), '=>', String(e?.message ?? e).slice(0, 160));
  }
}

process.exit(0);
