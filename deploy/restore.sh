#!/bin/sh
# Restores a backup into the production database (replaces its content).
#   ./restore.sh backups/quarn-2026-09-27T0300.sql.gz
# Also used once to bootstrap a new server from a dump of the current database.
set -eu
file="${1:?usage: ./restore.sh <backup.sql.gz>}"
[ -f "$file" ] || { echo "no such file: $file" >&2; exit 1; }

printf "This REPLACES the production database with %s. Type 'restore' to continue: " "$file"
read -r answer
[ "$answer" = "restore" ] || { echo "cancelled"; exit 1; }

compose="docker compose -f docker-compose.prod.yml"
$compose stop backend
$compose exec -T db psql -U quarn_user -d postgres -c "DROP DATABASE IF EXISTS quarn_db WITH (FORCE);" -c "CREATE DATABASE quarn_db OWNER quarn_user;"
gunzip -c "$file" | $compose exec -T db psql -q -v ON_ERROR_STOP=1 -U quarn_user -d quarn_db
$compose start backend
echo "restored $file"
