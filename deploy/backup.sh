#!/bin/sh
# Database backups: compressed pg_dump, kept BACKUP_KEEP_DAYS days.
#   backup.sh once          — one backup now
#   backup.sh loop          — one backup every day at BACKUP_HOUR (the compose service)
set -eu

KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
HOUR="${BACKUP_HOUR:-3}"
DIR=/backups

backup_once() {
	stamp=$(date -u +%Y-%m-%dT%H%M)
	tmp="$DIR/.quarn-$stamp.sql.gz.part"
	# Write to a temporary name first: a half-written file never looks like a backup.
	pg_dump --no-owner --no-privileges | gzip -9 > "$tmp"
	gzip -t "$tmp"
	mv "$tmp" "$DIR/quarn-$stamp.sql.gz"
	find "$DIR" -name 'quarn-*.sql.gz' -mtime +"$KEEP_DAYS" -delete
	echo "backup ok: quarn-$stamp.sql.gz ($(du -h "$DIR/quarn-$stamp.sql.gz" | cut -f1))"
}

case "${1:-once}" in
	once) backup_once ;;
	loop)
		backup_once # right away at start-up, then daily
		while true; do
			now=$(date -u +%s)
			next=$(date -u -d "$(date -u +%Y-%m-%d) ${HOUR}:00:00" +%s 2>/dev/null || echo 0)
			[ "$next" -le "$now" ] && next=$((next + 86400))
			[ "$next" -le "$now" ] && next=$((now + 86400)) # date without -d support
			sleep $((next - now))
			backup_once || echo "backup FAILED" >&2
		done
		;;
	*) echo "usage: backup.sh once|loop" >&2; exit 2 ;;
esac
