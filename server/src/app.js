import express from 'express'; import helmet from 'helmet'; import cors from 'cors'; import cookieParser from 'cookie-parser'; import morgan from 'morgan'; import rateLimit from 'express-rate-limit'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import auth from './routes/auth.js'; import menu from './routes/menu.js'; import orders from './routes/orders.js'; import admin from './routes/admin.js';
const app=express(); const origin=process.env.CLIENT_ORIGIN||'http://localhost:5173';
app.use(helmet({ crossOriginResourcePolicy:{policy:'cross-origin'} })); app.use(cors({origin,credentials:true,methods:['GET','POST','PUT','PATCH','DELETE']})); app.use(express.json({limit:'100kb'})); app.use(cookieParser()); app.use(morgan('tiny')); app.use('/uploads',express.static('uploads'));
// Origin verification provides CSRF protection for the cookie-authenticated API.
app.use((req,res,next)=>{if(['POST','PUT','PATCH','DELETE'].includes(req.method) && req.headers.origin && req.headers.origin!==origin)return res.status(403).json({message:'Request origin rejected.'});next();});
const limiter=rateLimit({windowMs:15*60e3,limit:120,standardHeaders:true,legacyHeaders:false,message:{message:'Too many requests. Please wait a moment.'}}); app.use('/api',limiter); app.use('/api/auth/login',rateLimit({windowMs:15*60e3,limit:10,message:{message:'Too many sign-in attempts. Please wait 15 minutes.'}}));
app.use('/api/auth',auth);app.use('/api/menu',menu);app.use('/api/orders',orders);app.use('/api/admin',admin);app.get('/api/health',(_q,r)=>r.json({ok:true}));
const clientBuild = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (process.env.NODE_ENV === 'production') { app.use(express.static(clientBuild)); app.get('*', (_req, res) => res.sendFile(path.join(clientBuild, 'index.html'))); }
app.use((_q,r)=>r.status(404).json({message:'Not found.'}));app.use((err,_q,r,_n)=>{console.error(err);r.status(500).json({message:'Something went wrong. Please try again.'});}); export default app;
