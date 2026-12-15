# Shared by backup and restore. Consume the entire stream to catch truncated archives.
encrypt_archive() {
  openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:BACKUP_PASSPHRASE -out "$1"
}

decrypt_archive() {
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE -in "$1"
}

verify_archives() {
  decrypt_archive "$1" | gzip -dc | awk '
    /^-- PostgreSQL database dump$/ { header=1 }
    /^-- PostgreSQL database dump complete$/ { footer=1 }
    END { exit !(header && footer) }
  ' || return 1
  decrypt_archive "$2" | gzip -t || return 1
  decrypt_archive "$2" | tar -tzf - >/dev/null
}
