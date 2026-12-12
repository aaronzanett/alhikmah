# Backup & Restore

## What runs today

| Piece | Where | Status |
|---|---|---|
| Daily automatic backup (app data + uploaded files) | API server (`server/backup-schedule.ts`), set in Admin → **Backup** | **Works.** Runs once a day after the set time (WIB), writes an encrypted file to `BACKUP_DIR`, prunes by retention |
| "Simpan di server" (same, on demand) | Backup page (`POST /api/backup/run`) | **Works** |
| Download a stored backup | Backup page → history → download icon (`GET /api/backup/stored/:name`) | **Works.** Returned decrypted as the normal JSON file, ready for "Pulihkan" |
| Manual backup / restore of all module data | Backup page (`server/backup.ts`, `/api/backup`) | **Works.** Exported by the server straight from PostgreSQL |
| Backup history | Backup page | Real: every run (manual, stored, automatic; success or failure) adds a `backup_runs` row; exports also add an audit-log entry |
| Full database dump (`pg_dump`, includes accounts) at 02:00 WIB | `.github/workflows/db-backup.yml` + `scripts/backup-db.sh` | Ready, **inert** until the `DATABASE_URL` secret exists. Use it for disaster recovery |

### Automatic backup (Admin › Backup › Jadwal backup otomatis)

The API checks once a minute. When "Backup harian aktif" is on, the set time (WIB) has passed and today's automatic
backup hasn't run yet, it:

1. builds the same file as a manual backup (below);
2. gzips it and, when "Enkripsi file backup" is on, encrypts it with AES-256-GCM using `BACKUP_ENCRYPTION_KEY`;
3. writes `backup-al-hikmah-<time>.json.gz[.enc]` to `BACKUP_DIR` (default `./backups`, git-ignored);
4. deletes stored backups older than the retention period (minimum 7 days);
5. logs the run (`Otomatis`, size, counts) in the history and the audit log. A failure is logged as "Gagal" with
   the reason and is tried again the next day; "Simpan di server" runs it at once.

A Postgres advisory lock makes sure only one API process runs it when several are running.

Server settings (`.env`):

| Variable | Meaning |
|---|---|
| `BACKUP_DIR` | Folder for stored backups. Copy it off the server (e.g. `rclone sync backups remote:al-hikmah` from cron) for an off-site copy |
| `BACKUP_ENCRYPTION_KEY` | Secret for encrypted backups. **Keep a copy outside the server**: without it, encrypted backups can't be opened. Changing it makes older encrypted files unreadable by the app |

Generate a key with `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.
If encryption is on and the key is missing, every run is logged as failed with that reason.

### Manual backup (`GET /api/backup/export`, super admin)

The file (`backup-al-hikmah-<time>.json`, format version 3) holds:
- every row of the `records` table (all modules), with branch/NIS scope, order, timestamps and author;
- branches;
- `payment_intents` and `payment_events`;
- uploaded files (`files` table: gallery/news/hero images, logo, report-card templates), base64.

It also holds a manifest (row count per module) and a SHA-256 checksum. User accounts and password hashes are
**not** included, so a leaked file never leaks credentials and a restore can't lock current admins out.

### Manual restore (`POST /api/backup/restore`, super admin)

1. The page uploads the file with `dryRun: true`. The server checks the format, version, checksum, manifest counts,
   unknown modules and duplicate ids. Then it shows, module by module, how the counts will change.
2. When confirmed, one transaction does the following:
   - replaces all module data and payments;
   - upserts branches (never deletes them);
   - **merges** the audit log and the backup history, which are never overwritten;
   - verifies every module's count against the manifest.

   Any mismatch rolls everything back.
   Uploaded files are added when missing and never deleted (a file id always holds the same bytes).
3. Version-2 files (before uploads were stored as files) are still accepted. Old version-1 files (made by the earlier
   browser-side backup) are refused: they were incomplete.

Timestamps come back with millisecond precision (JSON dates), not microsecond.

## Enabling the daily `pg_dump` (GitHub workflow)

1. Create a read-only Postgres role for backups (`pg_read_all_data` on Postgres 14+).
2. Add repository secrets:
   - `DATABASE_URL` – connection string for that role
   - `BACKUP_PASSPHRASE` – long random passphrase; store a copy offline (without it backups cannot be restored)
   - optional off-site copy: `BACKUP_S3_URI`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`
3. Run the workflow once manually (**Actions → Daily database backup → Run workflow**) and confirm the artifact appears.

Each run: `pg_dump` → gzip → GPG AES-256 → integrity check (decrypt + verify dump footer) → artifact kept 30 days (+ optional S3 copy).
If the job fails, GitHub emails the repository admins; also enable Actions failure notifications for the IT contact.

If the backend is Supabase, its built-in daily backups (Pro plan) / PITR complement — not replace — this off-platform copy.

## Restore

```bash
gpg --decrypt al-hikmah-<timestamp>.sql.gz.gpg | gunzip | psql "$TARGET_DATABASE_URL"
```

Always restore into a **new** database first, verify, then switch the app over.

## Monthly restore test (required)

1. Download the latest artifact.
2. Restore into a scratch database.
3. Spot-check: student count, latest bill, latest audit-log entry.
4. Record the result in the Backup page history (note field).

A backup that has never been restored is not a backup.

## UU PDP notes

- Backups contain personal and specific (health, financial) data → always encrypted; never commit dumps to git.
- Retention: as set on the Backup page (default 30 days rolling). Data-subject deletion requests are honoured in backups by expiry (document this in the response to the requester).
