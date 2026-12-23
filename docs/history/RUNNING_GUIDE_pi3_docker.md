# 🚀 Quarn Application | Running Guide

This guide provides the simple steps to launch all three components of the Quarn ecosystem: **Backend**, **Mobile**, and **Admin Dashboard**. It also includes instructions for deploying the backend to a **Raspberry Pi (Lite OS)**.

---

## 1. 🗄️ Backend (Go & Database)
The core engine that handles users, audio metadata, and prayer settings.

1.  Open a terminal.
2.  Navigate to the backend: `cd backend`
3.  **Run the service**: `docker-compose up --build`
    *   *Note: This will automatically set up PostgreSQL and start the Fiber API on port 8080.*
    *   **Logging**: The backend uses structured JSON logging. You can enable pretty-printing or debug mode in the `.env` file:
        *   `PRETTY_LOG=true` (For readable terminal output)
        *   `DEBUG=true` (To see low-level trace logs)

---

## 2. 🍓 Raspberry Pi (Lite OS) Deployment
If you are deploying the backend on a headless Raspberry Pi (OS Lite / Terminal Only) with SSH enabled:

1.  **Connect via SSH**:
    Connect to your Raspberry Pi from your main computer:
    `ssh pi_username@your_pi_ip`
2.  **Find the Correct IP Address**:
    If you see `127.0.1.1` or `::ffff:127.0.1.1`, this is your **local loopback address** (internal to the Pi). To find your actual network IP (e.g., `192.168.1.XX`) to connect your mobile app, run:
    `hostname -I`
    *(Use the first IP address returned)*
3.  **Run the Optimized Pi Backend**:
    Navigate to the backend folder on your Pi and use the optimized Pi Docker configuration (which has lower memory limits suitable for a 1GB RAM Pi 3):
    `docker-compose -f docker-compose.pi.yml up --build -d`

---

## 3. 📱 Mobile App (React Native / Expo)
The premium user application for Quran, Azkar, and Prayer Times.

1.  Open a **new** terminal.
2.  Navigate to the mobile folder: `cd mobile`
3.  **Install dependencies**: `npm install` (Only needed once)
4.  **Check IP Connectivity**: 
    *   Copy `mobile/.env.example` to `mobile/.env`.
    *   Set `EXPO_PUBLIC_BACKEND_URL` to your backend, e.g. `http://192.168.1.XX:8080` (your machine's LAN IP, or the Raspberry Pi IP found using `hostname -I`). **Do not use `127.0.1.1`.**
5.  **Launch Expo**: `npx expo start`
6.  Scan the QR code with your phone (using the **Expo Go** app).

---

## 4. 🎨 Admin Dashboard (React / Vite)
The studio management portal for uploading professional recordings.

1.  Open a **third** terminal.
2.  Navigate to the admin folder: `cd admin`
3.  **Install dependencies**: `npm install` (Only needed once)
4.  **Launch Dashboard**: `npm run dev`
5.  Open `http://localhost:3000` in your browser.

---

## 5. 🎙️ Quran speech recognition server (optional)

The learning module can transcribe recitations with a model trained on Quran
recitation (`tarteel-ai/whisper-base-ar-quran`, Apache-2.0), self-hosted in
`asr/`. Without it, the app uses the phone's speech recognition.

```bash
docker compose --profile asr up -d --build   # first build downloads ~1 GB (torch + model)
```

The backend finds it through `ASR_URL` (already set in `docker-compose.yml`)
and the app switches automatically ("Auto" engine). It needs about 1 GB of RAM:
run it on a PC or small server, not on a Raspberry Pi 3.

## 💡 Troubleshooting Tips
*   **Mobile can't connect to Backend**: Ensure your phone and backend host (Computer or Raspberry Pi) are on the **same Wi-Fi network** and that `EXPO_PUBLIC_BACKEND_URL` in `mobile/.env` is correct (not `127.0.1.1`), then restart with `npx expo start -c`.
*   **Vite not found**: If `npm run dev` fails in the admin folder, try running `npx vite` directly.
*   **Database Reset**: If you need to restart from scratch, run `docker-compose down -v` to clear volumes, then `docker-compose up`.

---
*Created by Antigravity | April 2026*
