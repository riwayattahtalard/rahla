#!/usr/bin/env bash
# Installs a watchdog on the Raspberry Pi that brings Tailscale Funnel (and the
# backend) back by itself after a power or internet cut. Run once, on the Pi:
#   sudo bash install-pi-watchdog.sh
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Run with sudo"; exit 1; }

# 1. Start everything at boot, and restart tailscaled whenever it crashes
systemctl enable tailscaled
mkdir -p /etc/systemd/system/tailscaled.service.d
cat > /etc/systemd/system/tailscaled.service.d/restart.conf <<'EOF'
[Unit]
Wants=network-online.target
After=network-online.target

[Service]
Restart=always
RestartSec=10
EOF

# 2. The check: every 2 minutes, if the Pi is online on the internet but
#    Tailscale says it is offline, restart Tailscale and re-open the Funnel.
cat > /usr/local/bin/rahla-watchdog.sh <<'EOF'
#!/usr/bin/env bash
log() { logger -t rahla-watchdog "$*"; }

# No internet at all: nothing to fix yet, wait for the next run.
ping -c1 -W5 1.1.1.1 >/dev/null 2>&1 || { log "no internet, waiting"; exit 0; }

# Backend down: restart it.
if ! curl -s -m 5 -o /dev/null http://127.0.0.1:8080/; then
  for s in $(systemctl list-unit-files --type=service --no-legend | awk '{print $1}' | grep -iE 'rahla|quarn|backend'); do
    log "backend not answering, restarting $s"; systemctl restart "$s"
  done
fi

# Tailscale offline: restart it and turn the Funnel back on.
st=$(tailscale status --json 2>/dev/null | tr -d ' \n')
if ! echo "$st" | grep -q '"BackendState":"Running"' \
   || ! echo "$st" | grep -o '"Self":{[^}]*' | grep -q '"Online":true'; then
  log "tailscale offline, restarting"
  systemctl restart tailscaled
  sleep 20
  tailscale up --ssh >/dev/null 2>&1 || true
  tailscale funnel --bg 8080 >/dev/null 2>&1 || true
  log "after restart: $(tailscale status 2>&1 | head -1)"
fi
EOF
chmod +x /usr/local/bin/rahla-watchdog.sh

cat > /etc/systemd/system/rahla-watchdog.service <<'EOF'
[Unit]
Description=Keep Rahla backend and Tailscale Funnel reachable

[Service]
Type=oneshot
ExecStart=/usr/local/bin/rahla-watchdog.sh
EOF

cat > /etc/systemd/system/rahla-watchdog.timer <<'EOF'
[Unit]
Description=Run the Rahla watchdog every 2 minutes

[Timer]
OnBootSec=2min
OnUnitActiveSec=2min

[Install]
WantedBy=timers.target
EOF

systemctl daemon-reload
systemctl restart tailscaled
systemctl enable --now rahla-watchdog.timer
echo "Installed. Logs: journalctl -t rahla-watchdog -f"
