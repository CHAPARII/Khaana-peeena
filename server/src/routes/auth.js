import { Router } from 'express';
import bcrypt from 'bcrypt';
import db from '../database/db.js';
import { authenticate } from '../middleware/auth.js';
import { clearAuthCookie, setAuthCookie } from '../utils/auth.js';

const router = Router();
const maxAttempts = 5;
const lockForMs = 15 * 60 * 1000;

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role, mustChangePassword: Boolean(user.must_change_password) };
}

router.post('/login', async (req, res, next) => {
  const { email, password } = req.body || {};
  const address = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!/^\S+@\S+\.\S+$/.test(address) || address.length > 254 || typeof password !== 'string' ||
    password.length < 8 || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ message: 'Enter a valid email and password.' });
  }

  try {
    const user = db.prepare(
      'SELECT u.*, COALESCE(s.active, 1) AS active FROM users u LEFT JOIN staff_profiles s ON s.user_id = u.id WHERE u.email = ?'
    ).get(address);
    const now = new Date().toISOString();
    const invalid = () => res.status(401).json({ message: 'Invalid email or password. If your account is locked, try again later.' });

    if (!user?.active || (user.locked_until && user.locked_until > now)) return invalid();
    if (!await bcrypt.compare(password, user.password_hash)) {
      db.prepare(
        'UPDATE users SET ' +
        'failed_login_attempts = CASE WHEN locked_until IS NOT NULL THEN 1 ELSE failed_login_attempts + 1 END, ' +
        'locked_until = CASE WHEN locked_until IS NULL AND failed_login_attempts + 1 >= ? THEN ? ELSE NULL END ' +
        'WHERE id = ? AND (locked_until IS NULL OR locked_until <= ?)'
      ).run(maxAttempts, new Date(Date.now() + lockForMs).toISOString(), user.id, now);
      return invalid();
    }

    const active = db.prepare('SELECT active FROM staff_profiles WHERE user_id = ?').get(user.id);
    if (active && !active.active) return invalid();
    db.prepare('UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?').run(user.id);
    setAuthCookie(res, user);
    res.json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.post('/logout', (_req, res) => { clearAuthCookie(res); res.status(204).end(); });
router.get('/me', authenticate, (req, res) => res.json({ user: publicUser(req.user) }));
export default router;
