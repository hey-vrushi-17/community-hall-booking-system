# Data Export, Scheduled Backups, and Restore Runbook

This document describes how CivicSpaces protects community hall and booking data through controlled exports, scheduled backups, and a verified restore procedure.

## 1. Controlled Data Exports
Authorized administrators can export facility and booking records from **Admin → Backups & Exports** (`/admin/backups`) or via `GET /api/admin/exports`:

- **Halls Export**: `GET /api/admin/exports?dataset=halls&format=csv|json`
- **Bookings Export**: `GET /api/admin/exports?dataset=bookings&format=csv|json&status=ALL|PENDING|APPROVED|REJECTED|CANCELLED&includePii=false|true`
- **Controls**:
  - Requires a valid signed-in admin session (`getAdminSession()`).
  - Requester emails and phone numbers are masked by default unless `includePii=true` is explicitly selected.
  - CSV cells are formula-sanitized against spreadsheet injection.
  - Every export is recorded in the immutable audit log (`DATA_EXPORT_HALLS`, `DATA_EXPORT_BOOKINGS`).

## 2. Scheduled Backups
- **Schedule**: Configured in `vercel.json` to trigger `GET /api/cron/backup` daily at **02:00 UTC** (`0 2 * * *`).
- **Authentication**: Set `CRON_SECRET` in Vercel environment variables. Vercel automatically passes `Authorization: Bearer <CRON_SECRET>` when invoking the cron endpoint.
- **Storage**:
  - Snapshots are stored in `public.system_backups` with a SHA-256 checksum and record counts (`halls`, `bookings`, `maintenance`, `waitlist`, `feedback`).
  - If a private Supabase Storage bucket named `system-backups` exists, snapshots are also written to `snapshots/<SNAPSHOT_CODE>.json`.

## 3. Restore Process

### Option A: Application-Level Snapshot Restore (Recommended for Hall/Booking/Maintenance Recovery)
1. Sign in to `/admin` and open **Backups & Exports** (`/admin/backups`).
2. Select a saved snapshot from the table (or upload a previously downloaded `BKP-*.json` file).
3. Click **Dry-Run Restore** first to validate the JSON schema and verify the exact counts of halls, bookings, and maintenance windows without modifying live data.
4. Confirm with **Execute Restore** (`dryRun: false`). The server upserts records into `halls`, `bookings`, and `maintenance_windows` by primary key (`id`) and logs `BACKUP_RESTORE_EXECUTED` in the audit trail.

### Option B: Full Database Restore via Supabase PITR or `pg_dump` / `psql`
For full schema + auth + storage recovery:
1. **Supabase Point-in-Time Recovery (PITR)**: In the Supabase Dashboard under **Database → Backups**, choose a recovery timestamp prior to the incident and restore to a new branch or project.
2. **Logical SQL Backup (`pg_dump`)**:
   ```bash
   pg_dump "$DATABASE_URL" --format=custom --no-owner --no-privileges -f civicspaces-backup.dump
   ```
3. **Logical SQL Restore (`pg_restore`)**:
   ```bash
   pg_restore --dbname="$TARGET_DATABASE_URL" --clean --if-exists --no-owner --no-privileges civicspaces-backup.dump
   ```
4. Verify application health by checking `/admin/records`, `/admin/halls`, and `/admin/audit`.
