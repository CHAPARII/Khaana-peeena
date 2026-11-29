import jwt from 'jsonwebtoken';
const options = { httpOnly: true, sameSite: 'strict', secure: process.env.COOKIE_SECURE === 'true', maxAge: 1000 * 60 * 60 * 8, path: '/' };
export const tokenFor = (user) => jwt.sign({ id: user.id, role: user.role, name: user.name }, process.env.JWT_SECRET, { expiresIn: '8h' });
export const setAuthCookie = (res, user) => res.cookie('kp_token', tokenFor(user), options);
export const clearAuthCookie = (res) => res.clearCookie('kp_token', { ...options, maxAge: undefined });
