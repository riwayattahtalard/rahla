# Rahla — رحلة

*Your journey through the Quran.* Public name **Rahla** (package `app.rahla`); the code base and Go module keep the internal name *Quarn*.

## 🌟 Philosophy
Rahla is a premium spiritual companion app designed with a focus on high-performance architecture (Go Backend) and a stunning, native-first user experience (React Native).

## 🏗️ Architecture
The project follows **Clean Architecture** principles to ensure the code is testable, decoupled, and horizontally scalable.

> Layers, conventions and quality gates for contributors: see [ARCHITECTURE.md](ARCHITECTURE.md).
> Running it in production (HTTPS, backups, store builds): see [PI_DEPLOYMENT_GUIDE.md](PI_DEPLOYMENT_GUIDE.md) (a VPS + Docker alternative is in [docs/deploy-vps-docker.md](docs/deploy-vps-docker.md)).
> Older notes (April 2026 status, session logs, the Raspberry Pi plan) are kept in [docs/history/](docs/history/).

### Backend (Go)
- **Entities**: Core business models (User, Token, Zikr, Quran) defined in the `domain` package.
- **Services**: Business logic layer (Auth, Quran, Audio) with interfaces in `service/` and implementations in `service/impl/`.
- **Repositories**: Data persistence layer using **sqlx** for optimized PostgreSQL queries and connection pooling.
- **Delivery**: HTTP layer powered by **Fiber**, featuring centralized middleware for structured logging (**zerolog**), request tracing, and panic recovery.
- **Common**: Shared utilities for input validation (**go-playground/validator**) and typed application errors.

### Mobile (React Native / Expo)
- **Navigation**: React Navigation with safe-area support.
- **Design System**: Islamic-inspired premium UI tokens (Glassmorphism, dynamic animations).
- **State Management**: React Hooks and state-driven UI transitions.

---

## 🔐 Authentication System Features
- **Registration**: Multi-step flow with real-time password strength validation.
- **Login**: Secure JWT-based authentication (Access & Refresh tokens).
- **Password Recovery**: Secure 6-digit token system delivered via **Mailtrap HTTP API**.
- **Social Auth**: Scalable structure for Google and Apple login integration.
- **Security**: 
  - Passwords hashed using `bcrypt`.
  - Primary keys use `UUID v4` to prevent ID enumeration.
  - JWT tokens signed with HS256.
  - **Input Validation**: Strict schema validation using `go-playground/validator/v10`.
  - **Error Handling**: Centralized, typed `AppError` system for consistent, secure API responses.
  - **Observability**: Structured JSON logging via **zerolog** with Request ID correlation.

---

## 🎵 Precision Audio & Synchronization
Quarn features a studio-grade synchronization engine designed for deep spiritual immersion.
- **QDC Calibrated Sync**: Uses precisely edited audio tracks matched with 6,236 millisecond timing markers for flawless "Follow-Me" highlighting.
- **Global Audio Context**: A persistent playback engine in React Native that supports background playback and seamless discovery.
- **Smart Reader**: Powered by `FlatList`, the reader features automated smooth-scrolling and intro-calibration for "Isti'adha" and "Basmala" formulas.
- **Local Hosting**: All 114 Surahs are hosted locally on the backend, served via optimized Docker volume mounts for zero-latency retrieval.

- **Workflow**: Upload high-quality MP3/AAC -> Automatic unique safe-filename generation -> Direct DB linking to Surah/Ayah/Azkar.

---

## 🏆 Gamified Social Ecosystem
Quarn 2 introduces a robust social layer designed to foster communal accountability and collective spiritual growth.

### 👥 Spiritual Circles
- **Collaborative Mastery**: Create or join private circles to track spiritual progress together.
- **Shared Circle Goals**: Set communal targets (e.g., "1,000 verses this week") where every member's contribution counts toward a single, unified progress bar.
- **Social Nudge Engine**: Real-time activity feed that celebrates personal and communal milestones (Goal Met, Badge Earned, Circle Victory).
- **Hall of Fame**: Persistent circle-wide milestones like "Communal Pioneers" that memorialize the group's long-term spiritual legacy.

### 🔥 Momentum & Streaks
- **Individual & Group Streaks**: Track consecutive days/weeks of goal completion with visual "flame" indicators to maintain spiritual momentum.
- **Goal Achievers Leaderboard**: Real-time ranking of the most consistent members within a circle based on successful goal completion.

### 🤝 Shared Reflection Spaces
- **Reflective Interaction**: Dedicated spaces within circles for members to share spiritual thoughts, insights, and reflections on their journey.
- **Communal Unity**: Fosters a culture of mutual support and shared wisdom through threaded spiritual commentary.

### 🎨 Dynamic Circle Themes
- **Themed Dashboards**: Unlock premium visual themes (Gold, Emerald, Rose) for circles as they achieve higher milestones, personalizing the communal experience.

---

## 🧠 Independent Spiritual Intelligence (Phase 8)
Quarn 2 moves beyond being a tool to becoming an intelligent, independent spiritual companion.

### 🌿 Spiritual Garden
- **Visual Gamification**: A living dashboard that grows as you maintain your spiritual habits.
- **Growth & Decay Logic**: 
  - **Water**: Increased by Quran reading activity.
  - **Sunlight**: Increased by Dhikr/Azkar completion.
  - **Evolution**: The garden evolves from a "Seed" to a "Lush Oasis" as users maintain high consistency levels. Neglect causes the garden to slowly fade, providing a gentle, non-intrusive nudge.

### 🧭 AI Spiritual Compass
- **Independent Guidance**: A privacy-first, local emotional mapping engine (no external AI APIs).
- **Mood-Based Curation**: Users can input their current emotional state (e.g., Stressed, Grateful, Lost) to receive a "Spiritual Prescription"—curated Ayahs, Duas, and Insights tailored to their heart's needs.

### 🕋 AR Kaaba Vision
- **Augmented Orientation**: Uses device camera and magnetometer sensors to visualize the Kaaba in the user's real-world environment.
- **Precision Alignment**: Interactive feedback that visually guides the user toward the exact direction of Makkah through a high-tech AR interface.

### 🌍 Silent Solidarity
- **Anonymous Community Pulse**: A live global map showing anonymous pulses of other users currently engaged in prayer or reading across the world.
- **Global Ummah Connection**: Build a sense of spiritual unity without the distractions of traditional social media.

---

## 📚 Alphabet & Noorani Qaida (Phase 10)
Quarn includes a dedicated learning module for the Arabic alphabet and Tajweed basics.
- **Native ASR Speaking Exercises**: Uses `expo-speech-recognition` for real-time pronunciation feedback.
- **Dynamic Lessons**: Structured curriculum from Beginner to Advanced levels.
- **Lenient Matching**: Custom `arabicSimilarity` engine that handles dialectal variations and diacritic-free transcriptions.
- **Reference Grid**: Quick access to all 28 Arabic letters with high-quality audio examples.

---

## 🚀 Getting Started

### Prerequisites
- Docker & Docker Compose
- Node.js & npm
- Expo Go app for mobile testing

### Backend & Storage
1. `cd backend`
2. Run `docker-compose up --build`. This also mounts the `./uploads` folder for audio storage.

### Mobile Application
1. `cd mobile`
2. `npm install`
3. Update `src/api.js` with your computer's local IP (e.g., `192.168.1.XX`).
4. `npx expo start`

### Admin Dashboard
1. `cd admin`
2. `npm install`
3. `npm run dev` (Access at `http://localhost:3000`)
