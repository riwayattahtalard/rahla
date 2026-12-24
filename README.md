<p align="center">
  <img src="store/android/feature-graphic.png" alt="Rahla — رحلة · Your journey through the Quran" width="100%">
</p>

<h1 align="center">Rahla — رحلة</h1>

<p align="center">
  <em>Your journey through the Quran.</em><br>
  Read, listen, recite and memorise the Quran, one step a day. No ads, no tracking.
</p>

<p align="center">
  Android (package <code>app.rahla</code>) · Web · English, French, Arabic (RTL)
</p>

---

## Screenshots

<table>
  <tr>
    <td align="center"><img src="store/android/screenshots/fr/1-accueil.png" width="260" alt="Home"><br><sub>Home</sub></td>
    <td align="center"><img src="store/android/screenshots/fr/2-chemin.png" width="260" alt="The Path"><br><sub>The Path</sub></td>
    <td align="center"><img src="store/android/screenshots/fr/3-recitation.png" width="260" alt="Recitation"><br><sub>Recitation check</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="store/android/screenshots/fr/4-lecteur.png" width="260" alt="Quran reader"><br><sub>Quran reader</sub></td>
    <td align="center"><img src="store/android/screenshots/fr/5-ligues.png" width="260" alt="Leagues"><br><sub>Leagues</sub></td>
    <td align="center"><img src="store/android/screenshots/fr/6-enfants.png" width="260" alt="Rahla Kids"><br><sub>Rahla Kids</sub></td>
  </tr>
</table>

## Features

- **The Path**: 159 lessons in 10 sections, from Al-Fatiha to Juz' 'Amma. Each lesson mixes listening, reading and memorising; a placement test lets you skip surahs you already know.
- **Recitation check**: recite into the microphone and each word lights up when it is right. Missed or swapped words show at once and come back later for review.
- **Spaced repetition**: each verse comes back just before you would forget it.
- **Consistency, not competition**: daily goal, streak, quests, and leagues (Seed → Star) that reward regularity.
- **Rahla Kids**: a Qaida space for children, with no account, no social features and a parent gate.
- **Full Mushaf**: 114 surahs, translations, word-by-word meanings, tafsir (Muyassar / Ibn Kathir), page mode, tajweed colours.
- **Recitation audio**: great reciters, verse by verse, with repeat and follow-along highlighting.
- **Daily practice**: prayer times computed on the device, adhan, qibla, morning/evening azkar, prayer and fasting tracker, Ramadan mode.
- **Khatm plans and circles**: finish the Quran in N days alone or in a group; teachers assign surahs and follow the class.
- **Also**: stories of the prophets, hadith, the 99 names, home-screen widgets, offline packs.

Privacy: no ads, no trackers, no data resale. Location stays on the phone; all data can be exported or deleted from Settings.

## Stack

| Layer | Tech | Dir |
|-------|------|-----|
| Backend | Go (Fiber v2) + PostgreSQL 15 | [`backend/`](backend/) |
| Mobile + Web | React Native / Expo (New Architecture), react-native-web | [`mobile/`](mobile/) |
| Admin | React + Vite + Tailwind | [`admin/`](admin/) |
| ASR | Python (Whisper, self-hosted) | [`asr/`](asr/) |
| Landing | Static HTML (FR/EN/AR) | [`landing/`](landing/) |
| Promo video | Remotion | [`promo/`](promo/) |
| Deploy | systemd / Tailscale scripts | [`deploy/`](deploy/) |
| Store | Play Store listing and assets | [`store/`](store/) |

The backend follows a clean architecture: `domain` → `service` (interfaces) → `service/impl` → `repository` (sqlx/Postgres) → `delivery/http` (Fiber handlers). SQL migrations in `backend/migrations/` are embedded and applied at startup.

> The code base and Go module keep the internal name *Quarn* (`github.com/SafraouOussema/quarn-backend`).

## Getting started

Prerequisites: Docker, Node.js, and the Expo Go app or an Android emulator.

```bash
# Backend + database
docker compose up -d            # API on :8080, Postgres on :5434

# Mobile app
cd mobile
cp .env.example .env            # set EXPO_PUBLIC_BACKEND_URL to your machine's LAN IP
npm install
npm start

# Admin dashboard
cd admin
npm install
npm run dev                     # http://localhost:3000
```

### Tests

```bash
cd backend && go test ./...
cd mobile && npm test && npm run lint
```

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md): layers, conventions and quality gates
- [PI_DEPLOYMENT_GUIDE.md](PI_DEPLOYMENT_GUIDE.md): production on a Raspberry Pi 5 (a VPS + Docker alternative is in [docs/deploy-vps-docker.md](docs/deploy-vps-docker.md))
- [ANDROID_BUILD_GUIDE.md](ANDROID_BUILD_GUIDE.md): Android builds
- [LANCEMENT.md](LANCEMENT.md): launch checklist
- [docs/history/](docs/history/): older notes and session logs

## Content sources

Quran text, translations and tafsir come from the database (imported from Quran.com), never typed or generated. The prophet stories were drafted with AI help and are awaiting review by a scholar.
