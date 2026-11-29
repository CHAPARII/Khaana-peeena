import { Router } from 'express'; import bcrypt from 'bcrypt'; import db from '../database/db.js'; import { clearAuthCookie, setAuthCookie } from '../utils/auth.js';
const router = Router(); const MAX_ATTEMPTS = 5;
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) return res.status(400).json({ message: 'Enter a valid email and password.' });
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase().trim());
  const now = new Date();
  if (!user || (user.locked_until && new Date(user.locked_until) > now)) return res.status(401).json({ message: 'Invalid email or password. Try again later if your account is locked.' });
  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) { const attempts = user.failed_login_attempts + 1; db.prepare('UPDATE users SET failed_login_attempts=?, locked_until=? WHERE id=?').run(attempts, attempts >= MAX_ATTEMPTS ? new Date(Date.now()+15*60e3).toISOString() : null, user.id); return res.status(401).json({ message: 'Invalid email or password.' }); }
  db.prepare('UPDATE users SET failed_login_attempts=0, locked_until=NULL WHERE id=?').run(user.id); setAuthCookie(res, user);
  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role, mustChangePassword: !!user.must_change_password } });
});
router.post('/logout', (_req, res) => { clearAuthCookie(res); res.status(204).end(); });
router.get('/me', async (req, res) => { try { const jwt = (await import('jsonwebtoken')).default; const token = jwt.verify(req.cookies.kp_token, process.env.JWT_SECRET); const u = db.prepare('SELECT id,name,email,role,must_change_password FROM users WHERE id=?').get(token.id); if (!u) throw Error(); res.json({ user: { ...u, mustChangePassword: !!u.must_change_password } }); } catch { res.status(401).json({ message: 'Not signed in.' }); } });
export default router;
