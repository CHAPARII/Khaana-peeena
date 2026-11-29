import bcrypt from 'bcrypt';
import db from './db.js';

export async function bootstrapAdmin() {
  const password = process.env.ADMIN_PASSWORD;
  if (!password || process.env.NODE_ENV !== 'production') return;
  const email = (process.env.ADMIN_EMAIL || 'admin@khaanapeeena.in').trim().toLowerCase();

  if (db.prepare("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1").get()) return;

  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254 ||
    password.length < 12 || Buffer.byteLength(password) > 72 || password === 'ChangeMe!2026') {
    console.warn('Staff bootstrap requires a valid ADMIN_EMAIL and a strong ADMIN_PASSWORD.');
    return;
  }
  const hash = await bcrypt.hash(password, 12);
  db.transaction(() => {
    if (db.prepare("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1").get()) return;
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
      console.warn('Staff bootstrap email is already assigned to another account.');
      return;
    }
    const result = db.prepare(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')"
    ).run('Café Administrator', email, hash);
    db.prepare('INSERT INTO staff_profiles (user_id, phone, shift, salary, joining_date) VALUES (?, ?, ?, ?, ?)')
      .run(result.lastInsertRowid, '0000000000', 'Flexible', 0, new Date().toISOString().slice(0, 10));
  }).immediate();
}
