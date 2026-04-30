# 🚀 Quarn Application | Running Guide

This guide provides the simple steps to launch all three components of the Quarn ecosystem: **Backend**, **Mobile**, and **Admin Dashboard**.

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

## 2. 📱 Mobile App (React Native / Expo)
The premium user application for Quran, Azkar, and Prayer Times.

1.  Open a **new** terminal.
2.  Navigate to the mobile folder: `cd mobile`
3.  **Install dependencies**: `npm install` (Only needed once)
4.  **Check IP Connectivity**: 
    *   Open `src/api.js`.
    *   Ensure `BACKEND_IP` matches your computer's current local IP (e.g., `192.168.1.XX`).
5.  **Launch Expo**: `npx expo start`
6.  Scan the QR code with your phone (using the **Expo Go** app).

---

## 3. 🎨 Admin Dashboard (React / Vite)
The studio management portal for uploading professional recordings.

1.  Open a **third** terminal.
2.  Navigate to the admin folder: `cd admin`
3.  **Install dependencies**: `npm install` (Only needed once)
4.  **Launch Dashboard**: `npm run dev`
5.  Open `http://localhost:3000` in your browser.

---

## 💡 Troubleshooting Tips
*   **Mobile can't connect to Backend**: Ensure your phone and computer are on the **same Wi-Fi network** and that `api.js` has the correct `BACKEND_IP`.
*   **Vite not found**: If `npm run dev` fails in the admin folder, try running `npx vite` directly.
*   **Database Reset**: If you need to restart from scratch, run `docker-compose down -v` to clear volumes, then `docker-compose up`.

---
*Created by Antigravity | April 2026*
