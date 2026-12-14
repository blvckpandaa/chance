#!/bin/sh
# Encrypted backup of PostgreSQL and media (snimki are already encrypted at rest, this adds
# a second layer for the archive). Runs inside the "backup" compose service once a day.
#
# Needs: PGHOST PGUSER PGPASSWORD PGDATABASE BACKUP_PASSPHRASE
# Optional: BACKUP_DIR (/backups) MEDIA_DIR (/data/media) BACKUP_KEEP_DAYS (14) BACKUP_ONCE (unset)
set -eu

BACKUP_DIR="${BACKUP_DIR:-/backups}"
MEDIA_DIR="${MEDIA_DIR:-/data/media}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"

if [ -z "${BACKUP_PASSPHRASE:-}" ]; then
  echo "BACKUP_PASSPHRASE is empty: refusing to write unencrypted backups" >&2
  exit 1
fi

run_backup() {
  stamp="$(date -u +%Y%m%dT%H%M%SZ)"
  mkdir -p "$BACKUP_DIR"
  db="$BACKUP_DIR/db-$stamp.sql.gz.enc"
  media="$BACKUP_DIR/media-$stamp.tar.gz.enc"

  pg_dump --no-owner --format=plain | gzip -9 \
    | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:BACKUP_PASSPHRASE -out "$db"
  tar -C "$MEDIA_DIR" -czf - . \
    | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:BACKUP_PASSPHRASE -out "$media"

  # A backup that cannot be decrypted is not a backup: check the DB archive right away.
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE -in "$db" \
    | gunzip | head -c 100 | grep -q "PostgreSQL database dump"

  find "$BACKUP_DIR" -name '*.enc' -mtime +"$KEEP_DAYS" -delete
  echo "backup ok: $db $media"
}

if [ -n "${BACKUP_ONCE:-}" ]; then
  run_backup
  exit 0
fi

while true; do
  run_backup || echo "backup FAILED at $(date -u)" >&2
  sleep 86400
done
