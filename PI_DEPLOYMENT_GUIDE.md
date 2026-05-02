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
2. Start the services in detached (background) mode:
   ```bash
   docker compose -f docker-compose.pi.yml up --build -d
   ```
3. Check the logs to ensure the server and database started successfully:
   ```bash
   docker compose -f docker-compose.pi.yml logs -f
   ```
   _(Press `Ctrl+C` to exit the logs)._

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
   _(Ngrok will display a URL like `https://abcdef123.ngrok.app`. This is your new `BACKEND_IP` URL for the mobile app!)_

> **Tip to run Ngrok in the background:**
> If you close the terminal, Ngrok will stop. To keep it running, use `nohup`:
>
> ```bash
> nohup ngrok http 8080 > /dev/null 2>&1 &
> ```

---

## 6. 📱 Update the Mobile App

Now that your backend is running on the Pi, you need to point your mobile app to it.

1. Open `mobile/src/api.js` on your **main computer**.
2. Change `BACKEND_IP` to:
   - Your Pi's local network IP (`http://192.168.100.52:8080`) if you only want it to work on your home Wi-Fi.
   - Your **Ngrok URL** (e.g., `https://abcdef123.ngrok.app`) if you want the app to work from anywhere (cellular data, testing with friends, etc).
3. Rebuild or restart the Expo app.

---

## 7. 🛡️ Auto-Start (Power Outage Resilience)

If your Raspberry Pi loses power or restarts, you want Docker and Ngrok to turn back on automatically.

### Auto-Start Docker Backend
Tell Docker to always restart your containers:
```bash
docker update --restart unless-stopped quarn_db quarn_backend
```

### Auto-Start Ngrok
Create a system service for Ngrok to run on boot with a static domain:
```bash
sudo tee /etc/systemd/system/ngrok.service > /dev/null <<EOF
[Unit]
Description=Ngrok Tunnel
After=network.target

[Service]
ExecStart=/usr/bin/ngrok http --domain=unlivable-nearest-moisture.ngrok-free.dev 8080
Restart=always
User=root

[Install]
WantedBy=multi-user.target
EOF
```

Then enable and start the service:
```bash
systemctl daemon-reload
systemctl enable ngrok
systemctl start ngrok
```
