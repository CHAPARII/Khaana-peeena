# Khaana peeena

A full-stack café ordering system built with React, Vite, Express and SQLite.

## Run locally

1. Install Node.js 20 or later.
2. Copy `server/.env.example` to `server/.env`, then replace `JWT_SECRET` with a long random value.
3. Install all packages:

   ```bash
   npm install
   npm run install:all
   ```

4. Create the database, menu and default staff account:

   ```bash
   npm run seed
   ```

5. Start the website and API:

   ```bash
   npm run dev
   ```

Visit `http://localhost:5173`. The API runs at `http://localhost:4000`.

## Default administrator

The seed reads `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `server/.env`. Its example defaults are only for local development. Change the password immediately after first use and never commit `.env`.

## Security included

- bcrypt password hashing (12 rounds), httpOnly SameSite authentication cookie, 8-hour expiry and logout
- Role checks on all staff APIs (Admin / Manager / Staff)
- Login lockout after five failed attempts and endpoint rate limiting
- Helmet headers, strict credentialed CORS and unsafe-origin rejection for CSRF protection
- SQLite parameterized statements, input constraints, generic API errors and audit logs
- Image upload MIME and 2 MB size restrictions

## Production notes

Set `NODE_ENV=production`, `COOKIE_SECURE=true`, a production `CLIENT_ORIGIN`, use HTTPS behind a reverse proxy, and back up `server/data/khaana-peeena.db`. Replace the local uploads directory with managed object storage when deploying.

## Screens to capture for submission

1. Home hero and signature menu section
2. Responsive menu with search/filter
3. Cart drawer and checkout form
4. Order confirmation / tracking screen
5. Staff dashboard with live status controls
6. Mobile home and menu views
