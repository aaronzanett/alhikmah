#!/usr/bin/env bash
# Creates an encrypted, compressed logical backup of the Postgres database.
# Usage: DATABASE_URL=... BACKUP_PASSPHRASE=... scripts/backup-db.sh [output_dir]
# Restore: see docs/BACKUP.md
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
: "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE is required}"

OUT_DIR="${1:-backup}"
STAMP="$(date -u +%Y-%m-%dT%H%M%SZ)"
FILE="$OUT_DIR/al-hikmah-$STAMP.sql.gz.gpg"
mkdir -p "$OUT_DIR"

# --no-owner/--no-privileges keep the dump portable between environments.
pg_dump "$DATABASE_URL" --format=plain --no-owner --no-privileges \
  | gzip -9 \
  | gpg --batch --yes --symmetric --cipher-algo AES256 --passphrase-fd 3 --output "$FILE" 3<<<"$BACKUP_PASSPHRASE"

# Sanity check: the encrypted file must decrypt and contain a dump footer.
gpg --batch --quiet --decrypt --passphrase-fd 3 "$FILE" 3<<<"$BACKUP_PASSPHRASE" | gunzip | tail -n 5 | grep -q "PostgreSQL database dump complete"

echo "Backup written: $FILE ($(du -h "$FILE" | cut -f1))"
