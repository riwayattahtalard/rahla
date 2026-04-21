# Quarn Application - Technical Documentation

## 🌟 Philosophy
Quarn is a premium spiritual companion app designed with a focus on high-performance architecture (Go Backend) and a stunning, native-first user experience (React Native).

## 🏗️ Architecture
The project follows **Clean Architecture** principles to ensure the code is testable, decoupled, and horizontally scalable.

### Backend (Go)
- **Entities**: Core business models (User, Token, Zikr, Quran).
- **UseCases**: Business logic (Auth, Password Recovery, Social integration).
- **Repositories**: Data persistence layer (PostgreSQL with UUIDs).
- **Delivery**: HTTP layer powered by the **Fiber** framework for maximum speed.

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

---

## 🎵 Precision Audio & Synchronization
Quarn features a studio-grade synchronization engine designed for deep spiritual immersion.
- **QDC Calibrated Sync**: Uses precisely edited audio tracks matched with 6,236 millisecond timing markers for flawless "Follow-Me" highlighting.
- **Global Audio Context**: A persistent playback engine in React Native that supports background playback and seamless discovery.
- **Smart Reader**: Powered by `FlatList`, the reader features automated smooth-scrolling and intro-calibration for "Isti'adha" and "Basmala" formulas.
- **Local Hosting**: All 114 Surahs are hosted locally on the backend, served via optimized Docker volume mounts for zero-latency retrieval.

## 🎨 Admin Dashboard (React)
A dedicated management portal for the project administrators to upload and link professional studio recordings.
- **Aesthetic**: Matches the Quarn emerald gold design system.
- **Workflow**: Upload high-quality MP3/AAC -> Automatic unique safe-filename generation -> Direct DB linking to Surah/Ayah/Azkar.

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
