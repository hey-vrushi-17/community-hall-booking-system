<p align="center">
  <img src="./public/banner-branded.png" alt="CivicSpaces Banner" width="100%" />
</p>

# CivicSpaces — Community Hall Booking & Management System

CivicSpaces is a full-stack community hall booking and facility management platform built with **Next.js App Router, React, TypeScript, Tailwind CSS, and Supabase (Postgres, Auth, Storage, and Row Level Security)**.

---

## Core Features

### Public Visitors & Requesters
- **Landing Page (`/`)**: Explains the reservation review workflow, public policies, featured venues, and configurable help desk details.
- **Hall Directory (`/halls`)**: Search active halls and filter by **available event date**, **guest capacity**, **city/location**, and **amenities**.
- **Hall Details & Live Schedule (`/halls/[slug]`)**: View capacity, amenities, operating hours, usage policies, and an interactive **Month, Week, and Day** availability calendar with a hall selector dropdown, real-time Supabase approved booking and maintenance indicators, past-date/past-time protection, and privacy-redacted public conflict labels.
- **Booking Request Flow (`/request` & in-page modal)**: Submit structured `PENDING` booking requests validated by Zod and server business rules (capacity limits, operating hours, date validity, and slot conflicts).
- **Confirmation & Status Tracking (`/request/confirmation`, `/track`)**: Review submitted requests by reference code (`REQ-YYYY-XXXX`) with privacy-masked contact fields for unauthenticated lookups.
- **Supabase Auth & Citizen Portal (`/my-requests`, `/auth/callback`, `/auth/update-password`)**: Sign up, sign in, sign out, reset forgotten passwords, update contact profile, view personal booking requests under RLS, and **cancel pending requests**.

### Administrators & Staff
- **Protected Portal (`/admin`, `/admin/login`)**: Role-based access control backed by Supabase Auth + `public.profiles.role IN ('STAFF', 'ADMIN')` and server-side guards on every `/admin/*` page and `/api/admin/*` route.
- **Dashboard (`/admin`)**: Pending requests count, confirmed events, active maintenance count, hall utilization metrics, active closures, and recent audit activity.
- **Booking Request Queue (`/admin/queue`)**: Filterable, paginated review queue with conflict detection and transactional approval/rejection (`approve_booking_tx` RPC + PostgreSQL `btree_gist` exclusion constraint).
- **Booking Records (`/admin/records`)**: Searchable, paginated registry with date-range, hall, and status filters plus CSV export.
- **Master Calendar (`/admin/calendar`)**: Month view and daily schedule inspector distinguishing approved bookings from maintenance windows.
- **Hall Management (`/admin/halls`)**: Create, edit, feature, activate/archive halls, manage amenities, operating hours, policies, and imagery.
- **Maintenance Management (`/admin/maintenance`)**: Schedule, edit, and cancel maintenance windows with overlap protection against confirmed events.
- **Audit History (`/admin/audit`)**: Filterable, paginated audit trail of approvals, rejections, cancellations, facility updates, and maintenance actions.

---

## Tech Stack & Requirements

- **Node.js**: `>= 20.x` (verified on Node v24)
- **Package Manager**: `npm`
- **Framework**: Next.js 16 (App Router, Turbopack), React 19, TypeScript 5
- **Styling**: Tailwind CSS v4, Lucide React
- **Validation**: Zod
- **Backend**: Supabase Postgres, Supabase Auth, Supabase Storage, SQL Migrations & RLS (`@supabase/supabase-js`, `@supabase/ssr`)

---

## Supabase Project Setup

1. **Create a Supabase Project**
   - Sign in at [supabase.com/dashboard](https://supabase.com/dashboard) and click **New Project**.
   - Choose your organization, project name, strong database password, and region.

2. **Collect API Credentials**
   - Go to **Project Settings → API** and copy:
     - **Project URL** (`NEXT_PUBLIC_SUPABASE_URL`)
     - **anon / public** key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)
     - **service_role** key (`SUPABASE_SERVICE_ROLE_KEY`) — *Server-only; never expose in browser code or commit to git.*

3. **Configure Environment Variables**
   ```bash
   cp .env.example .env.local
   ```
   Fill in `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (required for server-side admin operations and bypassing strict PII RLS safely on trusted server routes)
   - `NEXT_PUBLIC_SITE_URL` (e.g., `http://localhost:3000` locally or your production domain for Auth email redirects)
   - `NEXT_PUBLIC_APP_TIMEZONE` (defaults to `Asia/Kolkata`; timestamps are stored in UTC in Postgres and rendered in this timezone)
   - Optional support contact overrides (`NEXT_PUBLIC_SUPPORT_OFFICE`, `NEXT_PUBLIC_SUPPORT_PHONE`, `NEXT_PUBLIC_SUPPORT_EMAIL`, `NEXT_PUBLIC_SUPPORT_HOURS`)

   > **Important:** If Supabase env vars are omitted, the app runs in an explicitly labeled **Development Sample Mode (Offline)**. If Supabase env vars are set but migrations have not been applied yet, the app surfaces an explicit setup-required state instead of pretending sample data is live.

4. **Configure Supabase Auth Redirect URLs**
   - In Supabase Dashboard → **Authentication → URL Configuration**:
     - Set **Site URL** to your `NEXT_PUBLIC_SITE_URL` (e.g. `http://localhost:3000`).
     - Add `http://localhost:3000/auth/callback` (and your production `/auth/callback`) to **Redirect URLs** so email verification and password recovery links work.

---

## Applying Migrations & Seeding Development Data

Production schema migrations are separated from development sample data:
- **Migrations**: `supabase/migrations/`
  1. `20261116000001_initial_schema.sql` — Tables, `btree_gist` exclusion constraints, indexes, and base RLS policies.
  2. `20261126000003_security_audit_and_rules.sql` — Hardened `handle_new_user()` (prevents client role escalation), profile role-update trigger, owner pending-booking cancellation RLS, `created_by` on maintenance, `approve_booking_tx` RPC, public schedule RPC, and `hall-images` Storage bucket policies.
- **Development Seed Only**: `supabase/seed.sql` — 15 sample halls, sample bookings, and sample maintenance windows for local/staging testing. Do **not** run `seed.sql` in production if you want a clean catalog.

### Apply via Supabase CLI
```bash
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```
To load development sample data locally or into a dev database, execute `supabase/seed.sql` via the Supabase Dashboard SQL Editor or `psql`.

### Apply via Supabase Dashboard SQL Editor
Run the migration files in order (`20261116000001_initial_schema.sql`, then `20261126000003_security_audit_and_rules.sql`), and optionally run `supabase/seed.sql` for development testing.

---

## Creating the First Administrator Securely

Public sign-ups always receive the `CITIZEN` role (`handle_new_user()` ignores any client-supplied role metadata, and a database trigger blocks non-admin role updates). No hardcoded or guessed passwords are ever used.

To provision the initial administrator (`vrushijain1008@gmail.com`):
1. In **Supabase Dashboard → Authentication → Users**, invite or create the user `vrushijain1008@gmail.com` (using **Invite user** or **Add user** without sharing secrets in source control).
2. The account owner (`vrushijain1008@gmail.com`) must complete **email verification and password setup** through Supabase's supported verification/recovery flow.
3. Run the idempotent bootstrap (safe to run multiple times):
   - **Via trusted server script (recommended):**
     ```bash
     npm run admin:bootstrap
     ```
   - **Or via Supabase SQL Editor** (after applying `supabase/migrations/20261215000029_admin_bootstrap_and_notification_outbox.sql`):
     ```sql
     SELECT public.bootstrap_initial_admin();
     ```
4. Sign in at `/admin/login` using `vrushijain1008@gmail.com` and the password set during step 2.

---

## Configuring Transactional Email Notifications

Booking notifications (customer request received, administrator new-request notice, and customer approval/rejection updates) are dispatched server-side through the idempotent `public.notification_outbox` table.

1. **Verify a Sender Domain in Resend (or configure SMTP):**
   - Sign in to [Resend](https://resend.com) and verify your sending domain (e.g., `notifications.yourdomain.org`).
   - Create a server-side API key (`RESEND_API_KEY`).
2. **Set Server-Side Environment Variables in `.env.local`** (never prefix with `NEXT_PUBLIC_`):
   - `EMAIL_FROM` — Verified sender address controlled by the project (e.g., `CivicSpaces <notifications@yourdomain.org>`).
   - `RESEND_API_KEY` — Server-side Resend API key (or configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`).
   - `ADMIN_NOTIFICATION_EMAIL` — Administrator inbox notified on new booking requests (defaults to `vrushijain1008@gmail.com`).
   - `SUPPORT_REPLY_TO_EMAIL` — Optional `Reply-To` address for customer-facing booking emails (defaults to `EMAIL_FROM`).

---

- **Hall Assistant (Optional OpenAI Integration)**: See below.
- **Smart Waitlist (`/halls/[slug]`, `/my-requests`, `/admin/waitlist`)**: Signed-in customers can join a waitlist for unavailable slots with preferred hall, date, time, and expected attendance (duplicate active entries prevented by a partial unique index and RLS). When a slot opens, the next eligible user receives an email and in-app notification with a timed claim window; claiming requires a fresh availability check and submits a `PENDING` booking request (never auto-confirmed).

---

## Hall Assistant (Optional OpenAI Integration)

The floating **Hall Assistant** (`/api/assistant`) connects to Supabase via controlled server-side tools (`search_halls`, `check_availability`, `get_my_bookings`) with Zod input validation and sliding-window rate limiting (`20` requests/minute).

- **Rule-Based Mode (Default):** Works out of the box without any AI API key.
- **Optional OpenAI Mode:** Set `OPENAI_API_KEY` (and optionally `OPENAI_MODEL`, default `gpt-4o-mini`) in `.env.local`. All OpenAI calls happen strictly on the server and automatically fall back to the rule-based engine if the key is unset or an upstream error occurs. Never prefix `OPENAI_API_KEY` with `NEXT_PUBLIC_`.

---

## Running Locally & Verification

```bash
npm install
npm run test:domain   # Domain rules, timezone, validation, and concurrency checks
npm run typecheck     # TypeScript strict check
npm run lint          # ESLint check
npm run dev           # Start development server at http://localhost:3000
npm run build         # Production Next.js build
```

---

## Deployment Notes & Known Limitations

- **Production Auth Secret**: Set `ENABLE_DEMO_ADMIN=false` (or omit it in `NODE_ENV=production`) and authenticate admins exclusively via Supabase Auth + `public.profiles`.
- **Service Role Key**: Keep `SUPABASE_SERVICE_ROLE_KEY` strictly on the server; never prefix it with `NEXT_PUBLIC_`.
- **No Payments or Email Dispatch**: Payment processing and outbound booking confirmation emails are intentionally out of scope; Supabase Auth handles account verification and password recovery emails.
- **Development Sample Mode**: In-memory mutations in unconfigured sample mode reset when the server process restarts.

## Digital Booking Documents & PDF Generation

CivicSpaces generates PDF booking confirmations, payment receipts, printable HTML layouts, and official administrator booking records directly on the server using [`pdf-lib`](https://pdf-lib.js.org/):

- **Library & Fonts**: `pdf-lib` (`^1.17.1`) with embedded `StandardFonts.Helvetica` and `StandardFonts.HelveticaBold` (A4 layout, no external binary or headless-browser dependency required).
- **Endpoints**:
  - `GET /api/bookings/[id]/confirmation?format=pdf|html` — Generates a downloadable PDF or printable confirmation layout for `APPROVED` bookings (authenticated owner) or an official booking record for any status (authenticated `ADMIN`).
  - `GET /api/bookings/[id]/receipt?format=pdf|html` — Generates a fee and payment receipt PDF or printable layout.
  - `GET /api/bookings/documents/history` — Lists available and generated digital documents for the signed-in user's **My Bookings** portal.
- **Security**: All private document endpoints require authentication, verify booking ownership or `ADMIN` role on the server, fetch live database records on each request, and omit personal data from URLs.

## Online Payments Setup (Razorpay / Stripe)

CivicSpaces supports **Razorpay (INR)** as the primary regional payment gateway for India (`Asia/Kolkata`) with Stripe supported as an optional fallback:

- **Server Environment Variables**:
  - `RAZORPAY_KEY_ID` — Razorpay Key ID (used to create server orders and initialize Razorpay Checkout).
  - `RAZORPAY_KEY_SECRET` — Server-only secret used for Orders API authentication, HMAC-SHA256 payment signature verification (`POST /api/payments/verify`), and issuing refunds (`POST /api/admin/bookings/[id]/refund`).
  - `RAZORPAY_WEBHOOK_SECRET` — Server-only secret for verifying `X-Razorpay-Signature` on `POST /api/payments/webhook` (`payment.captured` and `payment.failed`).
- **Security & Idempotency**:
  - Order amounts are calculated strictly on the server from live hall rates and deposit rules.
  - Payment status (`UNPAID`, `DEPOSIT_PAID`, `PAID`, `PARTIALLY_REFUNDED`, `REFUNDED`) is stored separately from booking status (`PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`).
  - Duplicate charges and duplicate webhooks are prevented via `provider_payment_intent_id` idempotency checks in `booking_payments`.

## Location-Based Hall Discovery (Maps)

- Set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` (restricted by HTTP referrer in Google Cloud Console) to enable Google Maps JS API markers on `/halls` Map View.
- When `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` is unset, `/halls` automatically provides an interactive regional coordinate map alongside the full **List View** and Google Maps directions links.

## Multilingual Support & Adding Languages

CivicSpaces supports **English (`en`)**, **Hindi (`hi`)**, **Marathi (`mr`)**, and **Kannada (`kn`)**, remembering the user's preference in `localStorage` and cookies (`civicspaces_lang`) and loading `Noto_Sans_Devanagari` for Devanagari scripts.

To add a new language:
1. Add the ISO language code to `AppLanguage` and `LOCALE_MAP` in `src/lib/i18n/language-context.tsx`, and add its key-value strings to `TRANSLATIONS`.
2. Add the corresponding entries to `LANGUAGE_LABELS`, `STATUS_NOTICES`, `PAYMENT_INSTRUCTIONS`, `VENUE_POLICY_UI`, and `SUBMISSION_API_MESSAGES` in `src/lib/i18n/notices.ts`.
3. Add the language button to the selector in `src/components/layout/civic-header.tsx` and, if needed, load the script font in `src/app/layout.tsx`.
