import 'dotenv/config';
import app from './app.js';
import { initializeDatabase } from './database/schema.js';
import { bootstrapAdmin } from './database/bootstrap-admin.js';
import { initializeMenu } from './database/seed-menu.js';

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is required. Copy .env.example to .env.');
}

initializeDatabase();
initializeMenu();
await bootstrapAdmin();
app.listen(process.env.PORT || 4000, () => {
  console.log(`Khaana Peeena API on ${process.env.PORT || 4000}`);
});
