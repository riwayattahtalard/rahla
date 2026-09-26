# 🍓 Raspberry Pi (Lite OS) Deployment Guide

This guide will walk you through deploying the Quarn Backend on a headless **Raspberry Pi OS Lite** (Terminal Only). Since there is no graphical interface, all steps are performed via command line.

---

## 1. 🔌 Connect via SSH

To manage your Pi from your main computer, use SSH.

1. Find your Pi's IP address. If `ifconfig` shows `127.0.1.1`, ignore it (that is the loopback address). Instead, use:
   ```bash
   hostname -I
   ```
   _Your actual IP is `192.168.100.52`._
2. From your main computer, open a terminal and SSH into the Pi:
   ```bash
   ssh root@192.168.100.52
   ```

---

## 2. 📦 Install Docker & Docker Compose

Since this is a fresh Lite OS, you need to install Docker.

1. **Update packages:**
   ```bash
   sudo apt update && sudo apt upgrade -y
   ```
2. **Install Docker:**
   ```bash
   curl -sSL https://get.docker.com | sh
   ```
3. **Add your user to the Docker group** (so you don't have to type `sudo` before every docker command):
   ```bash
   sudo usermod -aG docker $USER
   ```
   _(Log out and log back in, or reboot the Pi, for this to take effect: `exit` then SSH back in)._

---

## 3. 📂 Get the Project Code

You can transfer the project via Git or secure copy (`scp`).

**Option A: Using Git (Recommended)**

```bash
sudo apt install git -y
git clone https://github.com/your-username/quarn-repo.git
cd quarn-repo
```

**Option B: Using SCP (from your main computer)**
If the code is only on your computer, run this from your _main computer's terminal_:

```bash
scp -r /Users/safraououssema/Downloads/Quarn\ 2 root@192.168.100.52:~/quarn
```

Then SSH into the Pi and `cd ~/quarn`.

---

## 4. 🚀 Run the Backend

We have created a specific `docker-compose.pi.yml` file to run on a Raspberry Pi 3 B. It limits database memory usage to prevent your Pi from crashing due to low RAM (1GB).

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Create `backend/.env` with your secrets (it is **not** copied into the Docker image — compose loads it via `env_file`). At minimum:
   ```bash
   JWT_SECRET=<long random string, e.g. from: openssl rand -hex 32>
   MAILTRAP_TOKEN=...
   MAILTRAP_SENDER_EMAIL=...
   MAILTRAP_SENDER_NAME=Quarn
   # Optional: a real DB password (only takes effect on a fresh database volume)
   # POSTGRES_PASSWORD=...
   ```
   Postgres is bound to `127.0.0.1:5432`, so it is reachable from the Pi itself but not from the rest of the network.
3. Start the services in detached (background) mode:
   ```bash
   docker compose -f docker-compose.pi.yml up --build -d
   ```
4. Check the logs to ensure the server and database started successfully:
   ```bash
   docker compose -f docker-compose.pi.yml logs -f
   ```
   _(Press `Ctrl+C` to exit the logs)._
5. **Database migrations are automatic.** On start, the backend applies any new file from `backend/migrations/` (in order, once each, tracked in the `schema_migrations` table) and refuses to start if one fails — check the logs for `migration applied`. The older top-level `*.sql` scripts are one-off seeds and are not re-run.
6. **Admin access** — `/api/admin/*` and the admin dashboard only accept users with `is_admin = true`. Promote your account once:
   ```bash
   docker exec -i quarn_db psql -U quarn_user -d quarn_db -c "UPDATE users SET is_admin = true WHERE email = 'you@example.com';"
   ```

---

## 5. 🌍 Expose the Backend with Ngrok (Optional but Recommended)

Since your home internet likely has a dynamic IP address, you can use Ngrok to get a public, stable URL for your mobile app to connect to.

1. **Install Ngrok** on the Pi:
   ```bash
   curl -s https://ngrok-agent.s3.amazonaws.com/ngrok.asc | sudo tee /etc/apt/trusted.gpg.d/ngrok.asc >/dev/null
   echo "deb https://ngrok-agent.s3.amazonaws.com buster main" | sudo tee /etc/apt/sources.list.d/ngrok.list
   sudo apt update
   sudo apt install ngrok
   ```
2. **Authenticate Ngrok**:
   Get your authtoken from your Ngrok dashboard and run:
   ```bash
   ngrok config add-authtoken YOUR_AUTHTOKEN
   ```
3. **Start the Tunnel** (Forwarding port 8080):
   ```bash
   ngrok http 8080
   ```
   _(Ngrok will display a URL like `https://abcdef123.ngrok.app`. This is the backend URL for the mobile app — see section 6.)_

   The Pi compose file sets `PROXY_HEADER=X-Forwarded-For`, so rate limits apply per real client IP instead of treating every ngrok request as one user.

> **Tip to run Ngrok in the background:**
> If you close the terminal, Ngrok will stop. To keep it running, use `nohup`:
>
> ```bash
> nohup ngrok http 8080 > /dev/null 2>&1 &
> ```

---

## 6. 📱 Update the Mobile App

Now that your backend is running on the Pi, you need to point your mobile app to it.

1. On your **main computer**, copy `mobile/.env.example` to `mobile/.env`.
2. Set `EXPO_PUBLIC_BACKEND_URL` (no trailing `/api`) to:
   - Your Pi's local network IP (`http://192.168.100.52:8080`) if you only want it to work on your home Wi-Fi.
   - Your **Ngrok URL** (e.g., `https://abcdef123.ngrok.app`) if you want the app to work from anywhere (cellular data, testing with friends, etc).
3. Restart Expo with a cleared cache (`npx expo start -c`) or rebuild. For EAS builds, set the same variable in the build profile's `env` block in `eas.json`.

---

## 7. 🛡️ Auto-Start (Power Outage Resilience)

If your Raspberry Pi loses power or restarts, you want Docker and Ngrok to turn back on automatically.

### Auto-Start Docker Backend
Tell Docker to always restart your containers:
```bash
docker update --restart unless-stopped quarn_db quarn_backend
```

### Auto-Start Ngrok
To ensure Ngrok starts automatically on boot and uses your authtoken, use this command (it automatically finds the `ngrok` location on your Pi):

```bash
NGROK_PATH=$(which ngrok)
sudo tee /etc/systemd/system/ngrok.service > /dev/null <<EOF
[Unit]
Description=Ngrok Tunnel
After=network.target

[Service]
# We point to your specific config file to ensure your Authtoken is loaded
ExecStart=$NGROK_PATH http --config=/root/.config/ngrok/ngrok.yml --url=unlivable-nearest-moisture.ngrok-free.dev 8080
Restart=always
User=root

[Install]
WantedBy=multi-user.target
EOF

### Mobile App (Android)
For instructions on building the Android APK, stabilizing the environment, and handling permissions, refer to the [ANDROID_BUILD_GUIDE.md](./ANDROID_BUILD_GUIDE.md).

#### Voice Recognition Note
The mobile app requires native speech recognition permissions. If deploying to users for the first time, ensure they know that microphone access is required for pronunciation exercises. A "Skip" button is provided in case permissions are denied.
```

Then enable and start the service:
```bash
systemctl daemon-reload
systemctl enable ngrok
systemctl restart ngrok
```

---

## 8. 💾 Database Data Migration

To move your users and progress from your Mac to the Raspberry Pi:

1. **On your Mac:** Create a database backup.
   ```bash
   docker exec -t quarn_db pg_dump -U quarn_user -d quarn_db > database_backup.sql
   ```
2. **Transfer to Pi:**
   ```bash
   scp database_backup.sql root@192.168.100.52:~/quarn/
   ```
3. **Import on Pi:**
   ```bash
   cat ~/quarn/database_backup.sql | docker exec -i quarn_db psql -U quarn_user -d quarn_db
   ```

---

## 9. 📦 Mobile Production Build (EAS)

To generate an APK for your friends without needing Android Studio installed:

1. **Install EAS CLI:** `sudo npm install -g eas-cli`
2. **Login:** `eas login`
3. **Build APK:** 
   ```bash
   eas build -p android --profile preview
   ```
   _This will take 10-15 minutes and give you a download link for the .apk file._

---

## 10. 🛠️ Troubleshooting

### "Login Failed" or "Registration Failed"
If you get a generic error, check the backend logs on the Pi:
```bash
docker logs quarn_backend --tail 50
```

### Resetting a User Password (Manual)
If a user forgets their password, you can delete them so they can re-register:
```bash
docker exec -it quarn_db psql -U quarn_user -d quarn_db -c "DELETE FROM users WHERE email = 'user@email.com';"
```

### Android Studio "Command 'node' not found"
If you open Android Studio on Mac and it fails to find node, close it and open it from the terminal:
```bash
cd mobile/android
open -a "Android Studio" .
```
