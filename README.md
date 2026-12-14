# VETXUILT — Student Project Marketplace

A full-stack **student-first freelance and project collaboration marketplace** built with **Next.js App Router, TypeScript, Tailwind CSS, and Supabase** (Auth, PostgreSQL with Row-Level Security, Realtime, and Storage).

## Implemented Features

### Marketplace & Collaboration
- **Project Marketplace (`/projects`)**: Browse open student briefs with live text search, category filter, skill tag chips, sorting (newest, highest/lowest budget, earliest deadline), and project bookmarking (`saved_projects`).
- **Project Detail & Workspace (`/projects/[id]`)**:
  - **Bidding**: Verified students can submit proposals (amount, delivery timeline, implementation plan) or withdraw pending bids; project owners can atomically accept (`accept_bid` RPC) or reject bids.
  - **Milestones**: Client-created milestones with status transitions (`pending` → `in_progress` → `submitted` → `approved`) and optional payment gateway triggers.
  - **Deliveries**: Accepted developers upload deliverable packages directly to private storage (`project-files`), participants download via short-lived signed URLs, and clients accept deliveries, request revisions, or complete the project (`complete_project` RPC).
  - **Reviews**: Two-way ratings (overall, communication, quality, timeliness) and written reviews unlocked after project completion.
  - **Safety Reporting**: Any signed-in participant or viewer can report briefs/conduct directly to the moderation queue.
- **Project Posting (`/post-project`)**: Authenticated brief submission (enforced in SQL RLS for verified students) with direct link to the new workspace.

### Identity, Profiles & Community
- **Authentication (`/signup`, `/login`, `/auth/callback`)**: Email/password signup & login via Supabase Auth, campus email domain indicator (`.edu`, `.edu.in`, `.ac.in`), and open-redirect-safe `?next=` post-login redirects enforced at middleware level.
- **Student Profile & Avatar Upload (`/profile`)**: Edit college, course, department, study year, skills, bio, role, portfolio link, and upload profile photos to the `profile-photos` Storage bucket.
- **Student Verification (`/verification`)**: Direct upload of student ID / enrollment proof (JPG, PNG, PDF up to 10 MB) to the private `student-documents` Storage bucket, signed self-preview, and admin rejection feedback display.
- **Developer Directory & Public Portfolios (`/developers`, `/developers/[id]`)**: Searchable directory of student builders backed by non-PII SQL views (`public_developer_profiles`, `public_profile_reviews`)—emails, phone numbers, and ID documents are never exposed publicly.

### Workspace, Messaging, Notifications & Admin
- **Multi-Tab Dashboard (`/dashboard`)**: Overview of posted briefs, submitted bids, active collaborations, saved projects, and payment records.
- **Real-Time Messaging (`/messages`)**: Project conversation sidebar scoped by participant RLS with Supabase Realtime (`postgres_changes`) live message updates.
- **Notifications (`/notifications`)**: Trigger-generated activity alerts for new bids, bid decisions, deliveries, verification reviews, and messages, plus unread header indicator.
- **Admin Control Room (`/admin`)**: Database-role-protected moderation tabs for reviewing student verifications (with 60-second signed ID document previews and reviewer notes), triaging reports/disputes, and viewing platform totals.

### Payments & Sample Mode
- **Razorpay Integration (`/api/payments/create-order`, `/api/payments/webhook`)**: Server-side Razorpay order creation and HMAC-SHA256 signed webhook verification (`timingSafeEqual`, amount/currency validation, idempotency). Endpoints cleanly return `503` unless live payment credentials are configured—never faking payment completion.
- **Public Sample Mode**: Until live Supabase projects/builders exist (or when placeholders are left in `.env`), `/projects`, `/projects/demo-*`, `/developers`, and `/developers/demo-dev-*` render clearly labeled illustrative sample listings.

---

## Requirements

- **Node.js** 20.9+ (Node 22 LTS recommended)
- **npm**
- A **Supabase** project

---

## 1. Install

```bash
npm ci
```

---

## 2. Environment Configuration (`.env` vs `.env.local`)

This repository includes a **public `.env`** file containing safe defaults and browser-visible `NEXT_PUBLIC_*` settings:

```dotenv
NEXT_PUBLIC_APP_NAME=VETXUILT
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_ENABLE_DEMO_MODE=true
NEXT_PUBLIC_CAMPUS_DOMAINS=.edu,.edu.in,.ac.in
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
NEXT_PUBLIC_RAZORPAY_KEY_ID=
```

> **Security rule:** `.env` is intentionally tracked for public defaults and placeholders only. **Never** put private keys (`SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET`, `PAYMENT_WEBHOOK_SECRET`) in `.env` or any `NEXT_PUBLIC_*` variable. Place secret values in `.env.local` (gitignored) or your deployment host's environment secret manager.

Example `.env.local` for full local features:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-or-anon-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# Optional server-only secrets
SUPABASE_SERVICE_ROLE_KEY=
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
PAYMENT_WEBHOOK_SECRET=
ADMIN_EMAILS=admin@example.com
```

---

## 3. Configure Supabase Database & Storage

1. Create a project at https://supabase.com/dashboard.
2. Copy the Project URL and Publishable/Anon Key from **Project Settings → API** into `.env.local`.
3. In **SQL Editor**, run the migrations in order:
   1. `supabase/migrations/0001_initial_schema.sql`
   2. `supabase/migrations/0002_storage_buckets.sql`
   3. `supabase/migrations/0003_marketplace_workflows.sql`
4. In **Authentication → URL Configuration**:
   - Set **Site URL** to `http://localhost:3000` (or your production domain).
   - Add `http://localhost:3000/auth/callback` (and `https://YOUR_DOMAIN/auth/callback`) to **Redirect URLs**.
5. In **Authentication → Providers**, keep Email enabled and configure SMTP before production launch.
6. Enable Realtime replication on `public.messages` in **Database → Replication** if live chat updates are desired.

---

## 4. Create an Admin Account

1. Sign up and confirm your email normally, then log in once so your `profiles` row exists.
2. In Supabase **SQL Editor**, promote your account:

```sql
update public.profiles
set role = 'admin'
where email = 'YOUR_ADMIN_EMAIL';
```

3. Visit `/admin`. Authorization is enforced by Postgres RLS policies—not hidden UI buttons.

---

## 5. Run & Verify

```bash
# Development server
npm run dev

# Static checks & production build
npm run lint
npm run typecheck
npm run build

# Automated Playwright agent suites
npm run test:agents

# Full serial suite + HTML dashboard report
npm run test:all
```

---

## Routes Overview

| Route | Access | Purpose |
|---|---|---|
| `/` | Public | Landing page & marketplace overview |
| `/projects` | Public | Marketplace search, filters, sorting, bookmarks |
| `/projects/[id]` | Public / Participant | Brief, proposals, milestones, deliveries, reviews, reports |
| `/developers` | Public | Searchable directory of student builders |
| `/developers/[id]` | Public | Student portfolio & verified completed-work reviews |
| `/post-project` | Public UI / Verified RLS | Publish a new project brief |
| `/how-it-works` | Public | Step-by-step collaboration guide |
| `/trust` | Public | Privacy, academic integrity & safety standards |
| `/signup`, `/login` | Public | Supabase Auth signup & login (`?next=` redirect) |
| `/auth/callback` | Auth | Email confirmation code exchange |
| `/dashboard` | Protected | Multi-tab workspace (briefs, bids, builds, saved, payments) |
| `/profile` | Protected | Profile editor & avatar photo upload |
| `/verification` | Protected | Private student ID document upload & status |
| `/messages` | Protected | Real-time project conversation threads |
| `/notifications` | Protected | Activity feed & unread read-state management |
| `/admin` | Protected + Admin RLS | Verification review, report triage & platform stats |
| `/api/payments/create-order` | Authenticated API | Server-side Razorpay order creation |
| `/api/payments/webhook` | Webhook API | Signed Razorpay webhook verification |

---

## Pre-Launch Checklist

- [ ] Publish legal Terms, Privacy Policy, Refund Policy, and Academic Integrity rules
- [ ] Configure production SMTP in Supabase Auth
- [ ] Verify RLS policies across separate client, developer, and admin test accounts
- [ ] Complete Razorpay business compliance checks and test signed webhooks in sandbox mode
- [ ] Add server-side rate limiting / WAF rules on auth, upload, and API routes
