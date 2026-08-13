# OrParent — Orphanage Management & Donor Visibility Platform

A web application for OrParent to digitise orphanage, child, funding, document, and
educational-progress records, with role-based visibility for **Management/Operations**
staff versus **Donors**.

## Tech Stack & Why

| Layer      | Choice                                   | Why |
|------------|-------------------------------------------|-----|
| Runtime    | Node.js + Express                        | Fast to build a clean CRUD app with server-rendered pages; minimal moving parts for a scoped assignment. |
| Database   | SQLite (`better-sqlite3`)                | Zero-config, file-based, synchronous API — perfect for a self-contained assignment/demo. Schema is plain SQL, so migrating to Postgres/MySQL later is straightforward. |
| Views      | EJS + `express-ejs-layouts`              | Server-rendered HTML keeps the app simple to run/deploy (no separate frontend build step) while still giving a clean, responsive UI. |
| Auth       | `express-session` + `bcryptjs`           | Simple, well-understood session-cookie auth. Passwords are hashed with bcrypt, never stored in plaintext. |
| File uploads | `multer`                               | Handles document/photo uploads with type and size restrictions. |
| Sessions store | `connect-sqlite3`                    | Persists sessions to disk so logins survive server restarts. |

No frontend framework/build pipeline is used on purpose — it keeps setup to `npm install && npm start` with no compile step, which matters for a quick local run and a fast deploy.

## Data Model

```
users (id, name, email, password_hash, role[admin|operations|donor])
orphanages (id, name, location, contact_person, contact_phone, contact_email, capacity, responsible_staff, notes, created_by)
donor_orphanages (donor_user_id, orphanage_id)      -- which orphanages a donor is linked to
children (id, orphanage_id, full_name, display_name, date_of_birth, age, gender,
          date_of_joining, school_name, grade_level, health_notes, current_status, photo_path)
education_progress (id, child_id, entry_date, title, description, is_donor_visible)
funds (id, orphanage_id, amount, category, purpose_notes, transfer_date)
documents (id, orphanage_id, child_id, title, file_path, doc_type, is_donor_visible)
audit_log (id, user_id, action, entity_type, entity_id, details, created_at)
```

### Privacy-by-design for children's data
This was the most important design decision in the assignment brief, so it's enforced
at multiple levels rather than just in the UI:

- The `children` table splits fields into **sensitive** (`full_name`, `school_name`,
  `health_notes`) and **donor-safe** (`display_name` e.g. "Anjali K.", `age`,
  `grade_level`, `current_status`).
- Every donor-facing route (`routes/donor.js`) runs a **separate SQL query that only
  ever selects the donor-safe columns** — it's not a matter of hiding fields in the
  template; the sensitive columns are never fetched for a donor request in the first
  place.
- `education_progress` and `documents` both carry an explicit `is_donor_visible` flag
  that staff must consciously set — the default is **private**, so nothing is exposed
  to donors unless a staff member opts in.
- Donors can only see orphanages they're explicitly linked to via `donor_orphanages`;
  the route checks this before rendering anything.
- All state-changing actions are written to `audit_log` (who did what, when).

## Roles

| Role | Can do |
|------|--------|
| **admin** | Everything operations can do, plus delete orphanages. |
| **operations** | Add/edit orphanages, children, funds, documents, education entries. |
| **donor** | Read-only view of the orphanages they support, fund utilisation, donor-safe child summaries, donor-visible education updates and documents. |

## Core Workflows Implemented

- Add/edit/search orphanages (location, contact, capacity, staff)
- Add/edit children per orphanage, with sensitive vs. donor-safe fields
- Track fund transfers per orphanage by category (education/food/healthcare/infrastructure/other)
- Upload/manage documents (PDF/image/Office files) per orphanage, with a donor-visibility toggle
- Log educational progress entries per child, with a donor-visibility toggle
- Staff dashboard: orphanage/child counts, total funds, funds-by-category, recent activity
- Donor dashboard: orphanages supported, funds utilised, safe child summaries, shared updates & documents
- Search/filter for orphanages and children
- Audit trail of key actions (create/update/delete/login/logout)

## Assumptions

- A "donor" is linked to specific orphanages by an admin/operations user (via the
  `donor_orphanages` table) rather than self-registering — this mirrors how a real
  NGO would onboard a sponsor.
- Full user self-registration is out of scope; accounts are provisioned by staff.
  (Adding a simple admin "invite user" screen would be the next increment.)
- Local file storage is used for uploaded documents/photos. In a production
  deployment this would move to S3/Cloud Storage — the code isolates this in
  `routes/documents.js` so swapping the storage backend is a small, contained change.
- Currency is shown in ₹ (INR) since OrParent operates in India, per the brief.
- "Basic audit trail" is interpreted as an append-only log of key mutating actions
  visible to admins on the dashboard, not full field-level versioning.

## Project Structure

```
orparent/
├── server.js              # App entrypoint, middleware, route mounting
├── db/
│   ├── schema.sql          # Full DB schema
│   ├── database.js         # SQLite connection + schema bootstrap
│   └── seed.js              # Demo data + demo accounts
├── middleware/auth.js       # requireLogin, requireRole, audit logging
├── routes/                  # One file per resource (auth, dashboard, orphanages,
│                             #   children, funds, documents, donor)
├── views/                   # EJS templates (layout + per-resource views)
└── public/                  # CSS + uploaded files
```

## Running Locally

Requires Node.js 18+.

```bash
git clone https://github.com/Pavan2070/orparent.git
cd orparent
npm install
cp .env.example .env      # edit SESSION_SECRET if you like
npm run seed               # creates the SQLite DB and demo accounts
npm start
```

App runs at **http://localhost:3000**.

### Demo accounts (created by `npm run seed`)

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@orparent.org | Admin@123 |
| Operations | ops@orparent.org | Ops@12345 |
| Donor | donor@example.com | Donor@123 |

## Deploying to a Public URL

The app is a plain Node/Express server with no build step, so it deploys cleanly to
any Node host. Two easy free options:

**Render.com**
1. Push this repo to GitHub.
2. New → Web Service → connect the repo.
3. Build command: `npm install && npm run seed`
4. Start command: `npm start`
5. Add an environment variable `SESSION_SECRET` with a random string.
6. Render gives you a public `*.onrender.com` URL.

**Railway.app**
1. New Project → Deploy from GitHub repo.
2. Railway auto-detects Node; set the start command to `npm start` and add a
   pre-deploy/build step running `npm run seed` (or run it once via the Railway shell).
3. Set `SESSION_SECRET` in the Variables tab.

Note: SQLite is file-based, so on most free hosts the database resets on redeploy
unless you attach a persistent volume (Render "Disks", Railway volumes). For a
production rollout, swapping `better-sqlite3` for a hosted Postgres (e.g. via
`pg` + a small query-layer change) is the natural next step.

## Security Notes

- Passwords hashed with bcrypt (10 salt rounds), never logged or stored in plaintext.
- Sessions are HTTP-only cookies, 8-hour expiry.
- Role checks (`requireRole`) are enforced server-side on every route, not just hidden
  in the UI.
- Donor queries never select sensitive child columns (see "Privacy-by-design" above).
- File uploads are restricted by extension and 10MB size cap.
- All form inputs are validated server-side before writing to the database
  (required fields, numeric parsing, category whitelist for funds, etc.).

## Known Limitations / Next Steps

- No password-reset flow (out of scope for the assignment).
- No pagination on list views — fine at demo scale, would add for large datasets.
- Uploaded files are stored on local disk; move to object storage for a real deployment.
- Audit log is a simple linear list; a production version would add filtering/search.
