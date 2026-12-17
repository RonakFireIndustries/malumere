import { one } from './src/db.js';

const tests = [
  'SELECT 1 AS maxValue',
  'SELECT 1 AS maxvalue',
  'SELECT 1 AS mx',
  'SELECT 1 AS `maxValue`',
  'SELECT 1 maxValue',
  'SELECT MAX(id) maxValue FROM wp_ml_patients',
];

for (const sql of tests) {
  try {
    const row = await one(sql);
    console.log('OK  |', sql, '=>', row);
  } catch (e) {
    console.log('ERR |', sql, '=>', String(e?.message ?? e).slice(0, 160));
  }
}

process.exit(0);
