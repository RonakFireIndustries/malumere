import { one } from './src/db.js';

try {
  const rows = await one('SELECT id, name, duration FROM wp_ml_treatments ORDER BY id LIMIT 5');
  console.log('TREATMENTS', JSON.stringify(rows));
} catch (e) {
  console.log('TREATMENTS ERR', String(e?.message ?? e).slice(0, 200));
}
process.exit(0);
