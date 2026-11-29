import { Router } from 'express';
import bcrypt from 'bcrypt';
import db from '../database/db.js';
import { authenticate, allow } from '../middleware/auth.js';
import { audit } from '../utils/audit.js';

const router = Router();
router.use(authenticate);
const roles = ['admin', 'manager', 'staff'];

function readProfile(body = {}) {
  const text = value => typeof value === 'string' ? value.trim() : '';
  return {
    name: text(body.name),
    role: body.role,
    phone: text(body.phone),
    shift: text(body.shift),
    salary: body.salary === '' || body.salary == null ? NaN : Number(body.salary),
    joiningDate: text(body.joiningDate)
  };
}

function validProfile({ name, role, phone, shift, salary, joiningDate }) {
  const date = new Date(joiningDate);
  return name.length >= 2 && name.length <= 100 && roles.includes(role) &&
    /^[-+() 0-9]{7,20}$/.test(phone) && phone.replace(/\D/g, '').length >= 7 &&
    shift.length > 0 && shift.length <= 40 && Number.isFinite(salary) && salary >= 0 &&
    /^\d{4}-\d{2}-\d{2}$/.test(joiningDate) && Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === joiningDate;
}

router.get('/dashboard',allow('admin','manager'),(_req,res)=>{const today=db.prepare("SELECT count(*) count,COALESCE(sum(total),0) revenue FROM orders WHERE date(created_at)=date('now','localtime')").get(); const pending=db.prepare("SELECT count(*) count FROM orders WHERE status IN ('Pending','Preparing')").get().count; const popular=db.prepare('SELECT item_name name,SUM(quantity) quantity FROM order_items GROUP BY item_name ORDER BY quantity DESC LIMIT 5').all(); const latest=db.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 7').all(); res.json({today:{...today,pending},popular,latest});});
router.get('/staff',allow('admin','manager'),(_req,res)=>res.json(db.prepare('SELECT u.id,u.name,u.email,u.role,s.phone,s.shift,s.salary,s.joining_date joiningDate,s.active FROM users u JOIN staff_profiles s ON s.user_id=u.id ORDER BY u.name').all()));

router.post('/staff', allow('admin'), async (req, res, next) => {
  const profile = readProfile(req.body);
  const { email, password } = req.body || {};
  const address = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!validProfile(profile) || !/^\S+@\S+\.\S+$/.test(address) || address.length > 254 ||
    typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ message: 'Check the staff details. Passwords need at least 12 characters and at most 72 bytes.' });
  }

  try {
    const hash = await bcrypt.hash(password, 12);
    const id = db.transaction(() => {
      const { lastInsertRowid } = db.prepare(
        'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)'
      ).run(profile.name, address, hash, profile.role);
      db.prepare('INSERT INTO staff_profiles (user_id, phone, shift, salary, joining_date) VALUES (?, ?, ?, ?, ?)')
        .run(lastInsertRowid, profile.phone, profile.shift, profile.salary, profile.joiningDate);
      audit(req.user, 'create', 'staff', lastInsertRowid, profile.name);
      return lastInsertRowid;
    }).immediate();
    res.status(201).json({ id });
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ message: 'That email is already in use.' });
    next(error);
  }
});

router.patch('/staff/:id', allow('admin'), (req, res) => {
  const profile = readProfile(req.body);
  const id = Number(req.params.id);
  const active = req.body?.active;
  if (!validProfile(profile) || ![true, false, 0, 1].includes(active)) {
    return res.status(400).json({ message: 'Please complete valid staff details.' });
  }
  if (id === req.user.id && (!active || profile.role !== req.user.role)) {
    return res.status(400).json({ message: 'You cannot deactivate your own account or change your own role.' });
  }

  const saved = db.transaction(() => {
    const exists = db.prepare('SELECT 1 FROM staff_profiles WHERE user_id = ?').get(id);
    if (!exists) return false;
    db.prepare('UPDATE users SET name = ?, role = ? WHERE id = ?').run(profile.name, profile.role, id);
    db.prepare('UPDATE staff_profiles SET phone = ?, shift = ?, salary = ?, joining_date = ?, active = ? WHERE user_id = ?')
      .run(profile.phone, profile.shift, profile.salary, profile.joiningDate, Number(active), id);
    audit(req.user, 'update', 'staff', id, profile.name);
    return true;
  }).immediate();
  if (!saved) return res.status(404).json({ message: 'Staff member not found.' });
  res.json({ ok: true });
});

router.delete('/staff/:id', allow('admin'), (req, res, next) => {
  const id = Number(req.params.id);
  if (id === req.user.id) return res.status(400).json({ message: 'You cannot remove your own account.' });
  try {
    const removed = db.transaction(() => {
      const result = db.prepare('DELETE FROM users WHERE id = ?').run(id);
      if (result.changes) audit(req.user, 'delete', 'staff', id);
      return result.changes;
    }).immediate();
    if (!removed) return res.status(404).json({ message: 'Staff member not found.' });
    res.status(204).end();
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
      return res.status(409).json({ message: 'This account has an audit history. Deactivate it from the staff directory.' });
    }
    next(error);
  }
});

export default router;
