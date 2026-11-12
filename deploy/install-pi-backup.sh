#!/usr/bin/env bash
# Installs daily database + uploads backups on the Raspberry Pi (native
# install, no Docker), with an optional off-site copy. Run once, on the Pi:
#   sudo bash install-pi-backup.sh
#
# What it sets up:
#   /usr/local/bin/rahla-backup.sh      the backup itself
#   /etc/rahla-backup.conf              where to keep them, how long, off-site remote
#   rahla-backup.timer                  every day at 03:30 (local time)
#   /var/backups/rahla/                 quarn-<date>.sql.gz + uploads-<date>.tgz
#
# Off-site copy: install rclone (apt install rclone), configure a remote once
# (rclone config, e.g. a Google Drive, Backblaze B2 or Cloudflare R2 bucket),
# then put its name in OFFSITE_REMOTE in /etc/rahla-backup.conf. Without it
# the backups stay on the SD card only, which protects against mistakes but
# not against the card dying.
#
# Restore test (do it once, on a throwaway database, so the day it matters is
# not the first time):
#   createdb -U quarn_user -h localhost quarn_restore_test
#   gunzip -c /var/backups/rahla/quarn-<date>.sql.gz | psql -U quarn_user -h localhost quarn_restore_test
#   psql -U quarn_user -h localhost quarn_restore_test -c 'SELECT count(*) FROM users'
#   dropdb -U quarn_user -h localhost quarn_restore_test
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Run with sudo"; exit 1; }

APP_USER="${APP_USER:-rahlaapp}"
BACKEND_DIR="${BACKEND_DIR:-/home/$APP_USER/Quarn-2-backup/backend}"

if [ ! -f /etc/rahla-backup.conf ]; then
cat > /etc/rahla-backup.conf <<CONF
# Read by /usr/local/bin/rahla-backup.sh
BACKUP_DIR=/var/backups/rahla
KEEP_DAYS=14
# The backend's .env gives DB_URL (connection string) and the uploads folder lives next to it.
BACKEND_DIR=$BACKEND_DIR
# rclone remote for the off-site copy, e.g. "gdrive:rahla-backups" or "r2:rahla-backups". Empty: none.
OFFSITE_REMOTE=
CONF
fi

cat > /usr/local/bin/rahla-backup.sh <<'EOF2'
#!/usr/bin/env bash
set -euo pipefail
. /etc/rahla-backup.conf
log() { logger -t rahla-backup "$*"; echo "$*"; }

# DB_URL from the backend's .env (the only place the password lives).
DB_URL=$(grep -E '^DB_URL=' "$BACKEND_DIR/.env" | cut -d= -f2- | tr -d '"' || true)
[ -n "$DB_URL" ] || { log "DB_URL not found in $BACKEND_DIR/.env"; exit 1; }

mkdir -p "$BACKUP_DIR"
stamp=$(date +%Y-%m-%dT%H%M)
db="$BACKUP_DIR/quarn-$stamp.sql.gz"
up="$BACKUP_DIR/uploads-$stamp.tgz"

# Write to a temporary name first: a half-written file never looks like a backup.
pg_dump --no-owner --no-privileges "$DB_URL" | gzip -9 > "$db.part"
gzip -t "$db.part" && mv "$db.part" "$db"

# Admin uploads (story pictures, narrations, custom audio) are not in the database.
if [ -d "$BACKEND_DIR/uploads" ]; then
  tar czf "$up.part" -C "$BACKEND_DIR" uploads && mv "$up.part" "$up"
fi

find "$BACKUP_DIR" -name 'quarn-*.sql.gz' -mtime +"$KEEP_DAYS" -delete
find "$BACKUP_DIR" -name 'uploads-*.tgz' -mtime +"$KEEP_DAYS" -delete

if [ -n "${OFFSITE_REMOTE:-}" ] && command -v rclone >/dev/null; then
  if rclone sync "$BACKUP_DIR" "$OFFSITE_REMOTE" --quiet; then
    log "backup ok: $(basename "$db") ($(du -h "$db" | cut -f1)), off-site copy ok"
  else
    log "backup ok: $(basename "$db"), but the OFF-SITE COPY FAILED"
    exit 2
  fi
else
  log "backup ok: $(basename "$db") ($(du -h "$db" | cut -f1)); no off-site copy configured"
fi
EOF2
chmod 750 /usr/local/bin/rahla-backup.sh
mkdir -p /var/backups/rahla && chmod 700 /var/backups/rahla

cat > /etc/systemd/system/rahla-backup.service <<'EOF2'
[Unit]
Description=Rahla database and uploads backup
After=postgresql.service

[Service]
Type=oneshot
ExecStart=/usr/local/bin/rahla-backup.sh
EOF2

cat > /etc/systemd/system/rahla-backup.timer <<'EOF2'
[Unit]
Description=Daily Rahla backup

[Timer]
OnCalendar=*-*-* 03:30:00
Persistent=true
RandomizedDelaySec=10min

[Install]
WantedBy=timers.target
EOF2

systemctl daemon-reload
systemctl enable --now rahla-backup.timer
echo "Running a first backup now…"
/usr/local/bin/rahla-backup.sh
echo
echo "Installed. Next runs: systemctl list-timers rahla-backup.timer"
echo "Logs: journalctl -t rahla-backup"
echo "Off-site copy: apt install rclone && rclone config, then set OFFSITE_REMOTE in /etc/rahla-backup.conf"
