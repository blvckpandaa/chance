#!/usr/bin/env bash
# PostgreSQL and media. Use a fresh process for each run so an error in
# any stage of a pipeline aborts that run, including in the daily loop.
if [ -z "${BASH_VERSION:-}" ]; then exec bash "$0" "$@"; fi
set -euo pipefail
. "$(dirname "$0")/archive.sh"
umask 077

BACKUP_DIR="${BACKUP_DIR:-/backups}"
MEDIA_DIR="${MEDIA_DIR:-/data/media}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
: "${BACKUP_PASSPHRASE:?A passphrase is required for backups}"

if [ -z "${BACKUP_ONCE:-}" ]; then
  while true; do
    BACKUP_ONCE=1 bash "$0" || echo "backup FAILED at $(date -u)" >&2
    sleep 86400
  done
fi

test -d "$MEDIA_DIR" || { echo "Media directory missing: $MEDIA_DIR" >&2; exit 1; }
mkdir -p "$BACKUP_DIR"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
db="db-$stamp.sql.gz.enc"
media="media-$stamp.tar.gz.enc"
tmp="$(mktemp -d "$BACKUP_DIR/.partial.XXXXXXXX")"
trap 'rm -f "$tmp/$db" "$tmp/$media"; rmdir "$tmp"' EXIT

pg_dump --no-owner --format=plain | gzip -9 | encrypt_archive "$tmp/$db"
tar -C "$MEDIA_DIR" -cf - . | gzip | encrypt_archive "$tmp/$media"
verify_archives "$tmp/$db" "$tmp/$media"

mv "$tmp/$media" "$BACKUP_DIR/$media"
mv "$tmp/$db" "$BACKUP_DIR/$db"
find "$BACKUP_DIR" -maxdepth 1 -type f \( -name 'db-*.sql.gz.enc' -o -name 'media-*.tar.gz.enc' \) -mtime +"$KEEP_DAYS" -delete
echo "backup ok: $BACKUP_DIR/$db $BACKUP_DIR/$media"
