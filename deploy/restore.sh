#!/usr/bin/env bash
# Restore into an EMPTY database and media folder.
# docker compose --profile backup run --rm backup \
#   bash /deploy/restore.sh /backups/db-XXXX.sql.gz.enc /backups/media-XXXX.tar.gz.enc
if [ -z "${BASH_VERSION:-}" ]; then exec bash "$0" "$@"; fi
set -euo pipefail
. "$(dirname "$0")/archive.sh"
: "${BACKUP_PASSPHRASE:?A passphrase is required for restore}"
db="$1"
media="$2"
MEDIA_DIR="${MEDIA_DIR:-/data/media}"

verify_archives "$db" "$media"
decrypt_archive "$db" | gzip -dc | psql --single-transaction --set ON_ERROR_STOP=1
mkdir -p "$MEDIA_DIR"
decrypt_archive "$media" | tar -C "$MEDIA_DIR" -xzf -
echo "restored $db and $media"
