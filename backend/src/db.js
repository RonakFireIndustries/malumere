import mysql from 'mysql2/promise';
import { DB } from './env.js';

export const pool = mysql.createPool({
  host: DB.host,
  port: DB.port,
  user: DB.user,
  password: DB.password,
  database: DB.database,
  waitForConnections: true,
  connectionLimit: 10,
});

export function table(slug) {
  return `wp_ml_${slug}`;
}

export async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

export async function one(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows[0] ?? null;
}

export async function run(sql, params = []) {
  const [result] = await pool.execute(sql, params);
  return result.affectedRows;
}

export async function getConnection() {
  return pool.getConnection();
}

export async function endPool() {
  await pool.end();
}
