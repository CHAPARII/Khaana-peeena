import jwt from 'jsonwebtoken';
import db from '../database/db.js';

export function authenticate(req, res, next) {
  try {
    const { id } = jwt.verify(req.cookies.kp_token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    const user = db.prepare(
      'SELECT u.id, u.name, u.email, u.role, u.must_change_password FROM users u LEFT JOIN staff_profiles s ON s.user_id = u.id WHERE u.id = ? AND COALESCE(s.active, 1) = 1'
    ).get(id);
    if (!user) return res.status(401).json({ message: 'Please sign in to continue.' });
    req.user = user;
  } catch (error) {
    if (!['JsonWebTokenError', 'TokenExpiredError', 'NotBeforeError'].includes(error.name)) return next(error);
    return res.status(401).json({ message: 'Please sign in to continue.' });
  }
  next();
}

export const allow = (...roles) => (req, res, next) => roles.includes(req.user.role) ? next() :
  res.status(403).json({ message: 'You do not have access to this area.' });
