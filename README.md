# SympoFest — Silverton Institute of Technology

Official College Symposium & Event Management Portal for **Silverton Institute of Technology** (Anna Nagar, Chennai).

## Features

- **Home & Countdown**: Silverton Institute of Technology branding, SympoFest overview, configurable live event countdown, announcement banner, and category-filtered event tracks.
- **Event Directory & Detail Pages**: Dedicated detail pages with participation guidelines, judging criteria, team size rules, venue/date schedules, and live remaining seat availability.
- **Validated Registration & Unique ID (`SYMP-2026-XXXX`)**: Atomic SQLite transaction sequencing guarantees conflict-free permanent registration IDs and blocks duplicate email-per-event registrations.
- **Official PDF Registration Pass with Embedded QR Code**: Server-generated A4 PDF passes styled in Silverton's navy-and-amber identity, containing participant info, event schedule, `SYMP-2026-XXXX` ID, embedded QR code, and institution contact details.
- **Registration ID Lookup**: Participants can verify their Registration ID and email anytime to inspect their pass and re-download the PDF.
- **Administrator Dashboard**: Server-hashed authentication (or environment passcode), live statistics, Registration ID search, CSV export, event creation/editing, registration toggle, PDF pass downloads, and configurable countdown/announcement settings.

## Project Structure

- `server.ts` — Express server entry point (API routes, PDF streaming, Vite dev middleware / static serving)
- `server/db.ts` — SQLite schema, WAL setup, seed data, and atomic registration transactions
- `server/auth.ts` — `scrypt` password hashing, first-run admin bootstrap, and HMAC-SHA256 Bearer/pass tokens
- `server/pdf.ts` — `pdfkit` + `qrcode` A4 pass builder
- `src/App.tsx` — Client SPA router and data orchestration
- `src/components/` — Modular React views (`HomeView`, `EventsView`, `RegistrationView`, `LookupView`, `AdminView`, `PassConfirmationCard`, `Navbar`, `Footer`, `CountdownStrip`)
- `src/types/symposium.ts` — Shared TypeScript domain interfaces

## Database Schema (SQLite)

- `events`: Event metadata, guidelines JSON, judging criteria JSON, team bounds, capacity, schedule, and open/closed flag.
- `participants`: Normalized unique email, full name, mobile, college, department, and academic year.
- `registrations`: Unique `registration_code` (`SYMP-2026-0001`), `event_id` FK, `participant_id` FK, `team_name`, `team_members_json`, `status`, and composite `UNIQUE(event_id, participant_id)` constraint.
- `registration_sequences`: Atomic counter per year (`2026`) incremented inside `BEGIN IMMEDIATE` transactions.
- `administrators`: Administrator profiles and salted `scrypt` password hashes.
- `symposium_settings`: Configurable `target_date_iso`, `event_dates_label`, `announcement_text`, and `symposium_venue`.

## Environment Configuration

Copy `.env.example` to `.env` and adjust as needed:

```bash
cp .env.example .env
```

- `DATABASE_URL` — Optional hosted PostgreSQL URL (e.g., free Neon or Supabase database) for permanent cloud persistence. If unset, uses local SQLite.
- `ADMIN_EMAIL` — Optional administrator email when using `ADMIN_PASSCODE` (default: `admin@silverton.edu.in`)
- `ADMIN_PASSCODE` — Optional pre-configured administrator passcode (leave unset to use the one-time Admin Setup form on first launch)
- `SYMPOSIUM_DATABASE_PATH` — Optional path for SQLite database when `DATABASE_URL` is unset (default: `./data/sympofest.db`)
- `SYMPOSIUM_TARGET_DATE` — Optional ISO-8601 target date/time for the homepage countdown

## Running Locally

```bash
# 1. Install dependencies
npm install

# 2. Start development server (Express + Vite on http://localhost:3000)
npm run dev

# 3. Build and run in production mode
npm run build
NODE_ENV=production npm start
```

## Deploying on Render (Permanent Data on Free Tier)

1. Create a free PostgreSQL database on **Neon** (`neon.tech`) or **Supabase** (`supabase.com`) and copy its connection string (`DATABASE_URL`).
2. Create a new **Web Service** on Render connected to this repository (Runtime: **Node**).
3. Set the build and start commands:
   - **Build Command**: `npm install --include=dev && npm run build`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
4. Add environment variables in Render (**Environment** tab):
   - `NODE_ENV` = `production`
   - `DATABASE_URL` = *(your Neon/Supabase PostgreSQL connection string)*
   - `ADMIN_EMAIL` = `admin@silverton.edu.in`
   - `ADMIN_PASSCODE` = *(your chosen strong admin password)*
   - `SESSION_SECRET` = *(a random 32+ character string)*

## Institution Contact

- **College**: Silverton Institute of Technology
- **Location**: Anna Nagar, Chennai
- **Email**: info@silverton.edu.in
- **Phone**: +91 9893540326
- **Website**: www.silverton.edu.in
