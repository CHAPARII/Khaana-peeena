import jwt from 'jsonwebtoken';
export function authenticate(req, res, next) {
  try { req.user = jwt.verify(req.cookies.kp_token, process.env.JWT_SECRET); next(); }
  catch { return res.status(401).json({ message: 'Please sign in to continue.' }); }
}
export const allow = (...roles) => (req, res, next) => roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'You do not have access to this area.' });
