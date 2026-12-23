# Deploying Quarn on a VPS with Docker (alternative)

> Not the current production setup: the API runs natively on a Raspberry Pi 5,
> see [PI_DEPLOYMENT_GUIDE.md](../PI_DEPLOYMENT_GUIDE.md). This kit (`deploy/`) is
> kept for a move to a VPS.

For whoever runs the server. Target: one Linux machine (a VPS, or the Raspberry Pi later) with Docker. Everything lives in `deploy/`.

```
Internet ──443──▶ Caddy (HTTPS, Let's Encrypt)
                   ├── api.<domain>   → backend:8080 (Go API, static audio, uploads)
                   ├── admin.<domain> → admin panel (static files)
                   └── <domain>       → landing page (landing/, static, no build)
backend ──▶ db (PostgreSQL, not exposed)      backup ──▶ deploy/backups/ (daily)
backend ──▶ asr (optional speech recognition, not exposed)
```

## 1. First install

1. **DNS**: point `api.<domain>`, `admin.<domain>` and `<domain>` (A/AAAA records) at the server. Open ports 80 and 443.
2. **Configuration**: copy `deploy/.env.example` to `deploy/.env` and fill it in. Generate `POSTGRES_PASSWORD` and `JWT_SECRET` with `openssl rand -base64 32` (and 48). Keep comments on their own lines: in an env file, text after a value becomes part of it.
3. **Admin panel build**: it is pointed at the API at build time.
   ```bash
   cd admin && VITE_API_URL=https://api.<domain>/api npm ci && npm run build
   ```
4. **Start**:
   ```bash
   cd deploy && docker compose -f docker-compose.prod.yml up -d --build
   ```
   Caddy obtains the certificates on first start. Check `https://api.<domain>/health`.
5. **Data**: a fresh database gets the full schema on its own (the API applies `migrations/init.sql` then the numbered migrations at start-up; courses included), so the API starts on an empty database. The Quran text, translations, reciters and azkar come from the existing database. Load them once from a dump of the current machine:
   ```bash
   docker exec quarn_db pg_dump -U quarn_user --no-owner quarn_db | gzip > quarn-initial.sql.gz   # on the old machine
   cd deploy && ./restore.sh quarn-initial.sql.gz                                              # on the server
   ```
6. **Admin account**: sign up in the app, then:
   ```bash
   docker compose -f docker-compose.prod.yml exec db psql -U quarn_user -d quarn_db -c "UPDATE users SET is_admin = true WHERE email = 'you@example.com';"
   ```

Optional speech recognition (about 1 GB RAM): add `--profile asr` to the `up` command.

Audio (`backend/static`, `backend/uploads`) is served by Caddy directly from disk, with byte ranges and a 30-day cache; the API only serves JSON. `/health` answers 503 when the database is unreachable: point an uptime monitor at `https://api.<domain>/health`.

## 2. Backups

- The `backup` service dumps the database at start-up, then **every day at `BACKUP_HOUR` (UTC)**, into `deploy/backups/quarn-<date>.sql.gz`, and keeps `BACKUP_KEEP_DAYS` days (14 by default). A dump is written to a temporary name and checked before it replaces anything.
- Audio uploaded from the admin panel lives in the `uploads` Docker volume (the API runs as an unprivileged user and writes there), not in the database dumps: include it in the off-site copy, e.g. `docker run --rm -v quarn_uploads:/u -v "$PWD/backups":/b alpine tar czf /b/uploads.tgz -C /u .`
- **Copy the backups off the server** (the server's disk is a single point of failure). For example, a nightly `rclone copy deploy/backups remote:quarn-backups` from cron.
- Backup now: `docker compose -f docker-compose.prod.yml exec backup sh /backup.sh once`.
- Restore: `./restore.sh backups/<file>.sql.gz`. It stops the API, replaces the database and restarts. **Test a restore every few months**: a backup you have never restored is a hope, not a backup.

## 3. Updates

```bash
git pull
cd admin && VITE_API_URL=https://api.<domain>/api npm run build && cd ..
cd deploy && docker compose -f docker-compose.prod.yml up -d --build
```

Database migrations run automatically when the API starts. A failing migration stops the API rather than serving a half-migrated schema. Back up first (`backup.sh once`) before a release with migrations.

## 4. Mobile app builds (EAS)

The app reads the API address from `EXPO_PUBLIC_BACKEND_URL` **at build time**. Set it once per EAS environment:

```bash
cd mobile
eas env:create --environment production --name EXPO_PUBLIC_BACKEND_URL --value https://api.<domain> --visibility plaintext
eas env:create --environment preview    --name EXPO_PUBLIC_BACKEND_URL --value https://api.<domain> --visibility plaintext
```

- `eas build --profile production --platform android|ios` builds a store version (Android App Bundle). Build numbers are incremented by EAS (`appVersionSource: remote`). Raise `version` in `app.json` for each public release.
- `eas submit --profile production` uploads to Google Play / App Store Connect (store accounts required).
- `preview` builds an installable APK for testers; `development` is the dev client (needed for speech recognition, text-to-speech and Reanimated).

⚠️ Without `EXPO_PUBLIC_BACKEND_URL`, a build falls back to the development tunnel in `mobile/src/config.js`. Never publish such a build.

## 5. Checklist before going public

- [ ] `https://api.<domain>/health` answers; the admin panel logs in.
- [ ] A backup exists in `deploy/backups/` and a restore was tested.
- [ ] Backups are copied off the server.
- [ ] Mobile builds use `EXPO_PUBLIC_BACKEND_URL` of the production API.
- [ ] Privacy policy URL (store listing) and support email are set.
