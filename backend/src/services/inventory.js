import { pool, query } from '../db.js';

let ensured = false;

async function ensureTables() {
  if (ensured) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS wp_ml_inventory_items (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      name VARCHAR(190) NOT NULL,
      brand VARCHAR(190) NULL,
      sku VARCHAR(100) NULL,
      unit VARCHAR(50) NULL,
      stock_quantity INT NOT NULL DEFAULT 0,
      reorder_level INT NOT NULL DEFAULT 0,
      unit_price DECIMAL(10,2) NULL,
      notes TEXT NULL,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      created_at DATETIME NOT NULL,
      updated_at DATETIME NOT NULL,
      PRIMARY KEY (id),
      KEY idx_inventory_name (name),
      KEY idx_inventory_active (is_active)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS wp_ml_inventory_movements (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      item_id BIGINT UNSIGNED NOT NULL,
      change_quantity INT NOT NULL,
      reason VARCHAR(190) NULL,
      reference_type VARCHAR(50) NULL,
      reference_id BIGINT UNSIGNED NULL,
      created_at DATETIME NOT NULL,
      PRIMARY KEY (id),
      KEY idx_inventory_movements_item (item_id, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
  ensured = true;
}

function cleanText(value, max = 190) {
  return String(value ?? '').trim().slice(0, max);
}

function normalizeItem(body = {}) {
  const name = cleanText(body.name, 190);
  const stockQuantity = Number.parseInt(String(body.stock_quantity ?? 0), 10);
  const reorderLevel = Number.parseInt(String(body.reorder_level ?? 0), 10);
  const priceRaw = body.unit_price === '' || body.unit_price === null || body.unit_price === undefined
    ? null
    : Number(body.unit_price);
  return {
    name,
    brand: cleanText(body.brand, 190) || null,
    sku: cleanText(body.sku, 100) || null,
    unit: cleanText(body.unit, 50) || null,
    stock_quantity: Number.isFinite(stockQuantity) ? stockQuantity : 0,
    reorder_level: Number.isFinite(reorderLevel) && reorderLevel >= 0 ? reorderLevel : 0,
    unit_price: priceRaw !== null && Number.isFinite(priceRaw) && priceRaw >= 0 ? Math.round(priceRaw * 100) / 100 : null,
    notes: cleanText(body.notes, 2000) || null,
    is_active: body.is_active === 0 || body.is_active === false || body.is_active === '0' ? 0 : 1,
  };
}

export async function listInventoryItems(args = {}) {
  await ensureTables();
  const page = Math.max(1, Number(args.page) || 1);
  const perPage = Math.min(100, Math.max(1, Number(args.perPage) || 20));
  const search = cleanText(args.search, 190);
  const stock = cleanText(args.stock, 30);
  const where = ['1=1'];
  const params = [];

  if (search) {
    where.push('(name LIKE ? OR brand LIKE ? OR sku LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like);
  }
  if (stock === 'low') where.push('stock_quantity <= reorder_level');
  if (stock === 'out') where.push('stock_quantity <= 0');
  if (stock === 'active') where.push('is_active = 1');

  const whereSql = ` WHERE ${where.join(' AND ')}`;
  const countRows = await query(`SELECT COUNT(*) AS c FROM wp_ml_inventory_items${whereSql}`, params);
  const total = Number(countRows[0]?.c ?? 0);
  const items = await query(
    `SELECT * FROM wp_ml_inventory_items${whereSql} ORDER BY is_active DESC, name ASC LIMIT ? OFFSET ?`,
    [...params, perPage, (page - 1) * perPage],
  );
  return { items, total, pages: Math.max(1, Math.ceil(total / perPage)), page, perPage };
}

export async function getInventoryItem(id) {
  await ensureTables();
  const rows = await query('SELECT * FROM wp_ml_inventory_items WHERE id = ? LIMIT 1', [Number(id) || 0]);
  const item = rows[0] ?? null;
  if (!item) return null;
  const movements = await query(
    'SELECT * FROM wp_ml_inventory_movements WHERE item_id = ? ORDER BY id DESC LIMIT 30',
    [Number(id) || 0],
  );
  return { item, movements };
}

export async function createInventoryItem(body = {}) {
  await ensureTables();
  const item = normalizeItem(body);
  if (!item.name) return { status: 400, body: { data: { message: 'Medicine name is required.' } } };

  const now = new Date();
  const result = await query(
    `INSERT INTO wp_ml_inventory_items (name, brand, sku, unit, stock_quantity, reorder_level, unit_price, notes, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [item.name, item.brand, item.sku, item.unit, item.stock_quantity, item.reorder_level, item.unit_price, item.notes, item.is_active, now, now],
  );
  const id = Number(result.insertId);
  if (item.stock_quantity !== 0) {
    await query(
      `INSERT INTO wp_ml_inventory_movements (item_id, change_quantity, reason, reference_type, reference_id, created_at)
       VALUES (?, ?, ?, 'manual', NULL, ?)`,
      [id, item.stock_quantity, 'Initial stock', now],
    );
  }
  const created = await getInventoryItem(id);
  return { status: 201, body: { data: created ?? { item: { id, ...item } } } };
}

export async function updateInventoryItem(id, body = {}) {
  await ensureTables();
  const itemId = Number(id) || 0;
  const existingRows = await query('SELECT * FROM wp_ml_inventory_items WHERE id = ? LIMIT 1', [itemId]);
  const existing = existingRows[0];
  if (!existing) return { status: 404, body: { data: { message: 'Inventory item not found.' } } };

  const item = normalizeItem({ ...existing, ...body, stock_quantity: existing.stock_quantity });
  if (!item.name) return { status: 400, body: { data: { message: 'Medicine name is required.' } } };

  await query(
    `UPDATE wp_ml_inventory_items
     SET name = ?, brand = ?, sku = ?, unit = ?, reorder_level = ?, unit_price = ?, notes = ?, is_active = ?, updated_at = ?
     WHERE id = ?`,
    [item.name, item.brand, item.sku, item.unit, item.reorder_level, item.unit_price, item.notes, item.is_active, new Date(), itemId],
  );
  const updated = await getInventoryItem(itemId);
  return { status: 200, body: { data: updated ?? { item: { ...existing, ...item, id: itemId } } } };
}

export async function adjustInventoryStock(id, body = {}) {
  await ensureTables();
  const itemId = Number(id) || 0;
  const delta = Number.parseInt(String(body.change_quantity ?? body.delta ?? 0), 10);
  if (!Number.isFinite(delta) || delta === 0) {
    return { status: 400, body: { data: { message: 'Stock change must be a non-zero number.' } } };
  }
  const reason = cleanText(body.reason, 190) || (delta > 0 ? 'Stock added' : 'Stock removed');

  const rows = await query('SELECT * FROM wp_ml_inventory_items WHERE id = ? LIMIT 1', [itemId]);
  const existing = rows[0];
  if (!existing) return { status: 404, body: { data: { message: 'Inventory item not found.' } } };

  const nextQty = Number(existing.stock_quantity ?? 0) + delta;
  if (nextQty < 0) {
    return { status: 400, body: { data: { message: 'Stock cannot go below zero.' } } };
  }

  const now = new Date();
  await query('UPDATE wp_ml_inventory_items SET stock_quantity = ?, updated_at = ? WHERE id = ?', [nextQty, now, itemId]);
  await query(
    `INSERT INTO wp_ml_inventory_movements (item_id, change_quantity, reason, reference_type, reference_id, created_at)
     VALUES (?, ?, ?, 'manual', NULL, ?)`,
    [itemId, delta, reason, now],
  );

  const updated = await getInventoryItem(itemId);
  return { status: 200, body: { data: updated ?? { item: { ...existing, stock_quantity: nextQty } } } };
}
