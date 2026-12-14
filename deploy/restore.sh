#!/bin/sh
# Restore from an encrypted backup into an EMPTY database and media folder.
#   docker compose --profile backup run --rm backup \
#     sh /deploy/restore.sh /backups/db-XXXX.sql.gz.enc /backups/media-XXXX.tar.gz.enc
set -eu
db="$1"
media="$2"
MEDIA_DIR="${MEDIA_DIR:-/data/media}"

openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE -in "$db" \
  | gunzip | psql --single-transaction --set ON_ERROR_STOP=1
mkdir -p "$MEDIA_DIR"
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE -in "$media" \
  | tar -C "$MEDIA_DIR" -xzf -
echo "restored $db and $media"
