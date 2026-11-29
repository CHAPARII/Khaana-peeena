import jwt from 'jsonwebtoken';

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === 'true',
  path: '/'
});

export function setAuthCookie(res, user) {
  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '8h' });
  res.cookie('kp_token', token, { ...cookieOptions(), maxAge: 8 * 60 * 60 * 1000 });
}

export const clearAuthCookie = res => res.clearCookie('kp_token', cookieOptions());
