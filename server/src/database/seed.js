import 'dotenv/config'; import bcrypt from 'bcrypt'; import db from './db.js'; import { initializeDatabase } from './schema.js';
import { initializeMenu } from './seed-menu.js';
if (process.env.NODE_ENV === 'production') {
  throw new Error('The demo account seed is for local development only. Use ADMIN_EMAIL and ADMIN_PASSWORD on the deployed service.');
}
initializeDatabase();
initializeMenu();
const adminEmail=process.env.ADMIN_EMAIL||'admin@khaanapeeena.in'; if(!db.prepare('SELECT id FROM users WHERE email=?').get(adminEmail)){const pw=process.env.ADMIN_PASSWORD||'ChangeMe!2026'; const id=db.prepare('INSERT INTO users(name,email,password_hash,role,must_change_password) VALUES(?,?,?,?,1)').run('Khaana Administrator',adminEmail,await bcrypt.hash(pw,12),'admin').lastInsertRowid;db.prepare('INSERT INTO staff_profiles(user_id,phone,shift,salary,joining_date) VALUES(?,?,?,?,?)').run(id,'9999999999','Morning',0,'2026-01-01'); console.log(`Admin created: ${adminEmail} — change the seeded password on first login.`);}
const staff=[['Ananya Mehra','ananya@khaanapeeena.in','manager','Morning'],['Ravi Kumar','ravi@khaanapeeena.in','staff','Morning'],['Zoya Khan','zoya@khaanapeeena.in','staff','Evening'],['Nikhil Shah','nikhil@khaanapeeena.in','staff','Evening']];for(const [name,email,role,shift] of staff){if(!db.prepare('SELECT id FROM users WHERE email=?').get(email)){const id=db.prepare('INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,?)').run(name,email,await bcrypt.hash('Welcome12345!',12),role).lastInsertRowid;db.prepare('INSERT INTO staff_profiles(user_id,phone,shift,salary,joining_date) VALUES(?,?,?,?,?)').run(id,'9000000000',shift,18000,'2026-02-01');}}
console.log('Menu and team sample data ready.');
