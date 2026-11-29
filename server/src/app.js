import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import auth from './routes/auth.js';
import menu from './routes/menu.js';
import orders from './routes/orders.js';
import admin from './routes/admin.js';

const app = express();
const production = process.env.NODE_ENV === 'production';
const origins = new Set([
  process.env.CLIENT_ORIGIN,
  process.env.RENDER_EXTERNAL_URL,
  production ? undefined : 'http://localhost:5173'
].filter(Boolean).map(origin => new URL(origin).origin));

if (process.env.RENDER === 'true') app.set('trust proxy', 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
  origin: (origin, callback) => callback(null, origins.has(origin)),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
}));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
morgan.token('route', req => req.path.replace(/^(\/api\/orders\/track\/).+$/, '$1[order]'));
app.use(morgan(':method :route :status :response-time ms'));
app.use('/uploads', express.static('uploads'));

app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const origin = req.get('Origin');
    const fetchSite = req.get('Sec-Fetch-Site');
    if ((origin && !origins.has(origin)) || (!origin && (fetchSite === 'cross-site' ||
      (req.cookies.kp_token && fetchSite !== 'same-origin')))) {
      return res.status(403).json({ message: 'Request origin rejected.' });
    }
  }
  next();
});

const rateOptions = { windowMs: 15 * 60 * 1000, standardHeaders: true, legacyHeaders: false };
app.use('/api', rateLimit({ ...rateOptions, limit: 120, message: { message: 'Too many requests. Please wait a moment.' } }));
app.use('/api/auth/login', rateLimit({ ...rateOptions, limit: 10, message: { message: 'Too many sign-in attempts. Please wait 15 minutes.' } }));
app.use('/api/auth', auth);
app.use('/api/menu', menu);
app.use('/api/orders', orders);
app.use('/api/admin', admin);
app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api', (_req, res) => res.status(404).json({ message: 'Not found.' }));

const clientBuild = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (production) {
  app.use(express.static(clientBuild));
  app.get('*', (_req, res) => res.sendFile(path.join(clientBuild, 'index.html')));
}
app.use((_req, res) => res.status(404).json({ message: 'Not found.' }));
app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid request body.' });
  if (error.type === 'entity.too.large') return res.status(413).json({ message: 'Request is too large.' });
  console.error(error);
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
});

export default app;
