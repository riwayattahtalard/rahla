# 🥧 Raspberry Pi 3 B Deployment & APK Distribution Plan

This plan outlines how to move your Quarn backend to a Raspberry Pi 3 B, solve the dynamic IP issue, and share an APK with your friends.

## 1. 🛠️ Hardware & OS Preparation
- **SD Card**: 32GB is currently enough (your audio is ~5GB), but **64GB Class 10** is recommended for longevity.
- **OS**: Install **Raspberry Pi OS Lite (64-bit)** using [Raspberry Pi Imager](https://www.raspberrypi.com/software/).
    - *Why Lite?* It has no desktop UI, leaving more RAM (you only have 1GB) for the Go backend and Postgres.
- **Optimization**: Set the GPU RAM to the minimum (16MB) in `raspi-config` to free up system memory.

## 2. 🌐 Solving the Dynamic IP (Cloudflare Tunnel)
To allow your friends to access the app from anywhere without you manually updating your IP every time the router restarts, use **Cloudflare Tunnel**.

1. **Setup Cloudflare**: Create a free Cloudflare account and add a domain (or use a free one).
2. **Install Cloudflared**:
   ```bash
   curl -L https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64 -o cloudflared
   chmod +x cloudflared
   sudo mv cloudflared /usr/local/bin/
   ```
3. **Create Tunnel**: Follow the Cloudflare dashboard to create a "Zero Trust" tunnel pointing to `http://localhost:8080` (your backend port).
4. **Stable URL**: You will get a permanent URL like `https://api.yourbrand.com`.

## 3. 📦 Backend Deployment (Docker)
Since the Pi 3 B has limited RAM, we need to optimize our `docker-compose.yml`.

### Memory-Optimized Postgres
Modify your `docker-compose.yml` to limit Postgres memory usage:
```yaml
db:
  image: postgres:alpine
  command: -c 'shared_buffers=128MB' -c 'max_connections=20'
  deploy:
    resources:
      limits:
        memory: 256M
```

### Data Migration
1. **Export DB**: Run `docker exec -t backend-db-1 pg_dumpall -c -U quarn_user > dump.sql` on your dev machine.
2. **Transfer**: Copy `dump.sql`, `backend/static`, and `backend/uploads` to the Pi using `scp`.
3. **Import**: Place `dump.sql` in the Pi's `init/` folder before running `docker-compose up`.

## 4. 📱 Creating the APK (EAS Build)
To give your friends an APK, use Expo's build service.

1. **Update Config**: In `mobile/src/config.js`, update `BASE_URL` to your new Cloudflare URL.
2. **Install EAS CLI**: `npm install -g eas-cli`
3. **Login**: `eas login`
4. **Configure**: `eas build:configure`
5. **Build APK**:
   ```bash
   eas build -p android --profile preview
   ```
   *Note: The `preview` profile generates an `.apk` file instead of an `.aab` file, allowing your friends to install it directly.*
6. **Share**: Once the build finishes, Expo will provide a download link or a QR code you can send to your friends.

## 📋 Pre-Deployment Checklist
- [ ] SD Card flashed with OS Lite.
- [ ] Docker & Docker Compose installed on Pi.
- [ ] Cloudflare Tunnel active and pointing to local port 8080.
- [ ] Database dumped and uploaded to Pi.
- [ ] Audio files (`static/audio`) uploaded to Pi.
- [ ] `config.js` in mobile app updated to Cloudflare URL.
- [ ] EAS Build triggered for Android APK.

> [!IMPORTANT]
> **Performance Tip**: Since the Pi 3 B is slow, the first build (`docker-compose up --build`) might take 10-15 minutes. Be patient!
