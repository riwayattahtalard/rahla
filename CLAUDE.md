# Rahla (Quarn)

Public name: **Rahla — رحلة**. Package id `app.rahla`. Internal repo name stays "Quarn".

## Stack

| Layer | Tech | Dir |
|-------|------|-----|
| Backend | Go (Fiber v2) + PostgreSQL 15 | `backend/` |
| Mobile | React Native / Expo (New Architecture) | `mobile/` |
| Admin | React + Vite + Tailwind | `admin/` |
| ASR | Python (Whisper, self-hosted) | `asr/` |
| Landing | Static HTML (FR/EN/AR) | `landing/` |
| Promo | Remotion | `promo/` |
| Deploy | systemd / Tailscale scripts | `deploy/` |
| Store | Play Store assets | `store/` |

## Architecture (backend)

`internal/domain` → `internal/service` (interfaces) → `internal/service/impl` → `internal/repository` (sqlx/Postgres) → `internal/delivery/http` (Fiber handlers).

Go module: `github.com/SafraouOussema/quarn-backend`. Migrations in `backend/migrations/NNNN_*.sql`, embedded and auto-applied at startup (tracked in `schema_migrations`).

## Running locally

```bash
# Backend + DB (Docker)
docker compose up -d          # quarn_backend :8080, quarn_db :5434

# Mobile
cd mobile && npm start        # Expo dev server

# Admin
cd admin && npm run dev       # Vite :5173
```

## Production

Raspberry Pi 5, native Go binary (not Docker). Exposed via **Tailscale Funnel** at `https://rahlaapp.tail015a17.ts.net`. See `PI_DEPLOYMENT_GUIDE.md`.

Deploy = rsync backend (exclude node_modules, .env, binary) → `go build` → `systemctl restart rahla-api`. Migrations auto-run.

## Key rules

- **Never push without explicit OK.** Commit locally only.
- **Tafsir is real data** (Muyassar ar / Ibn Kathir en from Quran.com import). Never generate AI commentary.
- **Prophet stories text was AI-written** and needs scholar review — flag this if content is edited.
- **Quran text/translations** come from the DB, never retyped or generated.
- **No images of human figures** (prophets or otherwise) — use abstract/landscape SVG scenes.
- **i18n**: all UI strings go through `t()` (en/fr/ar, `t(key, vars)` interpolates). Arabic = RTL.
- **Audio files / DB dumps stay out of git** (repo was cleaned from 27 GB to 98 MB).
- **Never suggest static IP in /etc/network/interfaces on the Pi** — it killed networking before.
- `.env` files are gitignored; secrets stay on the machine they run on.

## Tests

```bash
# Mobile
cd mobile && npm test         # node --test

# Mobile lint
cd mobile && npm run lint     # expo lint --max-warnings 0

# Backend
cd backend && go test ./...
```

## Launch blockers (user-side)

Tracked in `LANCEMENT.md`. Key items: EAS login, domain purchase, contact email, target-audience choice, Play developer account (personal = closed test first).
