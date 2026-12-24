# Déploiement du backend Rahla sur Raspberry Pi 5

Ce guide décrit l'installation réelle du backend sur le Pi 5, sans Docker : Go, PostgreSQL et un service systemd. C'est **le** guide de production. Pour un VPS avec Docker et Caddy, le kit `deploy/` et son guide [docs/deploy-vps-docker.md](docs/deploy-vps-docker.md) restent disponibles ; ils ne sont pas utilisés aujourd'hui. Il inclut les pièges rencontrés pendant l'installation (octobre–novembre 2026).

## État actuel (6 novembre 2026, réinstallation complète)

| Élément | État |
|---|---|
| Matériel | Raspberry Pi 5, 8 Go de RAM, carte microSD ADATA 64 Go (version de test ; un SSD NVMe est prévu pour la version finale) |
| Système | Raspberry Pi OS Lite 64 bits (Debian 13 « trixie »), réinstallé le 6 novembre, nom de machine `rahlaapp`, utilisateur `rahlaapp`, `sudo` sans mot de passe (`/etc/sudoers.d/rahlaapp`) |
| Accès | LAN : `rahlaapp@rahlaapp.local` (clé SSH du Mac ; l'IP DHCP change : `.237` en novembre, `.238` le 24 décembre). Tailscale : `rahlaapp.tail015a17.ts.net` / `100.108.173.91` |
| Backend | `~/Quarn-2-backup/backend`, Go 1.26.10, service `rahla-api`, port 8080 |
| Base de données | PostgreSQL 17 : `database_backup.sql` (mai) restaurée, puis migrations `0000` à `0022_prophet_stories` (25 prophètes, 73 chapitres). Mot de passe et `JWT_SECRET` aléatoires, uniquement dans le `.env` du Pi |
| Fichiers audio | `backend/static/audio` (4,9 Go), copiés avec rsync |
| Accès depuis Internet | **Tailscale Funnel actif** : `https://rahlaapp.tail015a17.ts.net` (santé, API et audio vérifiés depuis Internet ; la vraie IP du client apparaît bien dans les logs) |
| APK | `~/Downloads/Rahla-test-2026-11-03.apk` pointe sur cette URL |

Règle : on ne pousse rien sur GitHub et on ne déploie rien sur le Pi sans l'accord explicite du propriétaire.

---

## 1. Préparer la carte SD

1. Avec **Raspberry Pi Imager**, choisir **Raspberry Pi OS Lite (64-bit)**.
2. Avant d'écrire la carte, ouvrir les réglages (roue dentée) :
   - nom de machine : `rahlaapp`
   - utilisateur : `rahlaapp`, avec un mot de passe **sans `$`** (le shell interprète ce caractère et ça casse les scripts)
   - SSH : activé, connexion par mot de passe
3. Écrire la carte, la mettre dans le Pi, puis le démarrer.

## 2. Se connecter en SSH

```bash
ping rahlaapp.local
ssh rahlaapp@rahlaapp.local        # l'utilisateur est rahlaapp, pas pi
```

Pièges rencontrés :
- `Permission denied` : on essayait de se connecter avec `pi@`. L'utilisateur s'appelle `rahlaapp`.
- `REMOTE HOST IDENTIFICATION HAS CHANGED` : ça arrive après avoir réécrit la carte. Corriger avec `ssh-keygen -R rahlaapp.local`.
- `rahlaapp.local` ne fonctionne que sur le même réseau local. Pour l'accès à distance, utiliser Tailscale (section 9).

## 3. Installer les logiciels

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git build-essential postgresql postgresql-contrib

# Go (version ARM64) : prendre la version demandée par backend/go.mod (actuellement go 1.26)
wget https://go.dev/dl/go1.26.10.linux-arm64.tar.gz
sudo rm -rf /usr/local/go && sudo tar -C /usr/local -xzf go1.26.10.linux-arm64.tar.gz && rm go1.26.10.linux-arm64.tar.gz
echo 'export PATH=$PATH:/usr/local/go/bin' >> ~/.bashrc && source ~/.bashrc
go version

sudo systemctl enable --now postgresql
```

Node.js n'est pas nécessaire sur le Pi : le backend est écrit en Go.

## 4. Récupérer le code

Le dossier `~/Quarn-2-backup` du Pi **n'est pas un clone git** : le code du backend est copié depuis le Mac avec rsync (dépôt GitHub : `riwayattahtalard/rahla`, privé). Depuis le Mac :

```bash
rsync -a --exclude .env --exclude 'rahla-api*' --exclude node_modules \
  --exclude /static/audio --exclude /uploads \
  "/Users/safraououssema/Downloads/Quarn 2/backend/" \
  rahlaapp@rahlaapp.local:~/Quarn-2-backup/backend/
```

Le `.env`, le binaire, l'audio et les fichiers envoyés restent ceux du Pi.

## 5. Base de données

Le backend lit **`DB_URL`** (et non `DATABASE_URL`). Si `DB_URL` est absent, il utilise par défaut `postgres://quarn_user:quarn_pass@localhost:5432/quarn_db?sslmode=disable`.

```bash
sudo -u postgres psql <<'EOF'
CREATE USER quarn_user WITH PASSWORD 'quarn_pass';
CREATE DATABASE quarn_db OWNER quarn_user;
GRANT ALL PRIVILEGES ON DATABASE quarn_db TO quarn_user;
EOF
```

Restaurer la sauvegarde **avant** le premier démarrage du backend, pour avoir le texte du Coran, les traductions et les récitants. (Depuis le 12 novembre 2026 le backend démarre aussi sur une base vide : il applique lui-même `migrations/init.sql` puis les migrations numérotées. Avant, `0000_baseline` échouait avec `relation "users" does not exist`.)

```bash
# depuis le Mac
scp "database_backup.sql" rahlaapp@rahlaapp.local:~/
# sur le Pi
psql -U quarn_user -d quarn_db -h localhost < ~/database_backup.sql
psql -U quarn_user -d quarn_db -h localhost -c "SELECT COUNT(*) FROM users;"
```

Pièges rencontrés :
- Toujours ajouter `-h localhost`. Sans cette option, `psql` passe par le socket local et répond `Peer authentication failed`.
- Un mot de passe qui commence par `$` est vidé par le shell dans `CREATE USER ... '$Mot...'`. Le compte est alors créé avec un mot de passe différent de celui qu'on croit.

## 6. Configurer `backend/.env`

```bash
DB_URL=postgres://quarn_user:quarn_pass@localhost:5432/quarn_db?sslmode=disable
JWT_SECRET=<générer avec : openssl rand -base64 32>
PORT=8080
ALLOWED_ORIGINS=http://localhost:3000
PROXY_HEADER=X-Forwarded-For      # nécessaire derrière Tailscale Funnel (section 9)
# MAILTRAP_TOKEN=...              # facultatif : sans lui, aucun e-mail n'est envoyé
# ANDROID_CERT_SHA256=AA:BB:...   # facultatif : voir ci-dessous
```

Sans `JWT_SECRET`, le backend refuse de démarrer.

`ANDROID_CERT_SHA256` : les empreintes SHA-256 des clés de signature Android, séparées par des virgules (celle d'EAS, `npx eas-cli credentials`, et celle de Google Play, *Play Console → Intégrité de l'application → Signature de l'application*). Le backend publie alors `/.well-known/assetlinks.json`, et Android ouvre les liens vers le serveur (invitation à un cercle, sourate, récit) directement dans l'app. Sans elle, ces liens ouvrent la version web. Vérifier avec `curl https://<serveur>/.well-known/assetlinks.json`.

Les scripts d'import de données (`backend/scripts/*.js`) lisent le même `DB_URL` : `cd backend && node scripts/sync_translations.js fr`.

## 7. Compiler et lancer comme service

```bash
cd ~/Quarn-2-backup/backend
go build -o rahla-api .
./rahla-api        # test : attendre le message "server starting on port 8080", puis Ctrl+C
```

Créer le service systemd, qui redémarre tout seul après une coupure de courant :

```bash
sudo tee /etc/systemd/system/rahla-api.service > /dev/null <<'EOF'
[Unit]
Description=Rahla API Server
After=network.target postgresql.service
Requires=postgresql.service

[Service]
Type=simple
User=rahlaapp
WorkingDirectory=/home/rahlaapp/Quarn-2-backup/backend
ExecStart=/home/rahlaapp/Quarn-2-backup/backend/rahla-api
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable --now rahla-api
curl http://localhost:8080/health
```

Fichiers audio (4,9 Go, environ 30 minutes de copie) : ne pas redémarrer le Pi pendant la copie.

```bash
scp -r "/Users/safraououssema/Downloads/Quarn 2/backend/static/audio/"* \
  rahlaapp@rahlaapp.local:~/Quarn-2-backup/backend/static/audio/
```

## 8. Mettre à jour le backend (nouvelle version)

D'abord le `rsync` de la section 4 depuis le Mac, puis sur le Pi :

```bash
cd ~/Quarn-2-backup/backend && go build -o rahla-api .
sudo systemctl restart rahla-api
sudo journalctl -u rahla-api -n 30 --no-pager    # chercher les lignes "migration applied"
```

Les nouvelles migrations, et les données qu'elles contiennent (par exemple les histoires des prophètes), **s'appliquent automatiquement au démarrage**. Elles ne sont sautées que si `SKIP_MIGRATIONS=true`. Il n'y a rien à copier à la main dans la base. Le 24 octobre, la migration `0022_prophet_stories` s'est appliquée en moins d'une seconde. Le script `deploy-backend.sh` utilisé ce jour-là est resté bloqué pendant une heure sans raison utile : ne pas le réutiliser.

Vérification :

```bash
psql -U quarn_user -d quarn_db -h localhost -c "SELECT COUNT(*) FROM prophets; SELECT COUNT(*) FROM prophet_story_chapters;"
```

## 9. Accès stable depuis Internet : Tailscale (en place depuis le 6 novembre)

Au premier lancement de Funnel, l'erreur TLS `curl: (35)` est normale pendant une à deux minutes, le temps que le certificat soit délivré. Dans `journalctl -u tailscaled`, attendre la ligne `got cert`.

L'adresse IP du Pi (`192.168.1.234`, puis `.237`) change, et `rahlaapp.local` ne fonctionne ni en 4G ni sur la plupart des téléphones Android. On utilise la même solution que pour le projet GSA :

- **Tailscale** pour l'administration (SSH, déploiement) : le nom `rahlaapp.tail015a17.ts.net` ne change jamais.
- **Tailscale Funnel** pour l'app : il publie le port 8080 en HTTPS public sur `https://rahlaapp.tail015a17.ts.net`. C'est le Pi qui ouvre la connexion vers l'extérieur, donc il n'y a aucun port à ouvrir sur la box, et un changement d'IP ne casse rien.

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up --ssh --hostname=rahlaapp      # valider le lien affiché (même compte que GSA)
sudo tailscale funnel --bg 8080                  # reste actif après un redémarrage
tailscale funnel status
echo "PROXY_HEADER=X-Forwarded-For" >> ~/Quarn-2-backup/backend/.env
sudo systemctl restart rahla-api
```

Test depuis un téléphone en 4G : `https://rahlaapp.tail015a17.ts.net/health`.

Si `tailscale funnel status` affiche un autre nom, il faut changer l'URL de l'app (section 11) et recompiler l'APK.

Plus tard, avec un nom de domaine : Cloudflare Tunnel (par exemple `api.rahla.app`).

## 10. Réseau : à ne pas faire, et comment réparer

**Ne pas mettre d'IP fixe dans `/etc/network/interfaces`.** Debian 13 gère le réseau avec NetworkManager, et un bloc `auto eth0 / iface eth0 inet static` ajouté dans ce fichier a probablement coupé le réseau au redémarrage suivant. Pour avoir une adresse stable, utiliser Tailscale (section 9), ou à défaut une réservation DHCP dans l'interface de la box.

### 10.1 Réparer un Pi qui n'apparaît plus sur le réseau

Symptôme : la LED verte est allumée, mais aucun appareil Raspberry Pi n'apparaît au scan du réseau, même branché en Ethernet. Les adresses MAC des Pi 5 commencent par `2c:cf:67` ou `d8:3a:dd`.

Il faut un écran (câble **micro-HDMI**) et un clavier :

```bash
sudo nano /etc/network/interfaces    # supprimer le bloc auto eth0 / iface eth0 inet static / address / netmask / gateway
sudo reboot
ip addr                              # doit afficher une adresse 192.168.1.x sur eth0 ou wlan0
```

À éviter : réécrire la carte SD avec Raspberry Pi Imager. Ça efface la base du Pi, avec la progression enregistrée depuis le 24 octobre, que la sauvegarde `database_backup.sql` de mai ne contient pas.

## 11. APK Android pointant vers le Pi

L'URL du backend est intégrée à l'app au moment de la compilation. Elle est définie à trois endroits :
- `mobile/eas.json` : profils `preview` et `production`, variable `EXPO_PUBLIC_BACKEND_URL`
- `mobile/.env`
- `mobile/src/config.js` : `DEFAULT_BACKEND`, l'adresse utilisée si la variable est absente

Valeur actuelle : `https://rahlaapp.tail015a17.ts.net`. Il faut du HTTPS : un APK de release Android bloque le `http://` non chiffré.

Compilation locale, sans EAS. **Gradle et CMake plantent sur le chemin `Quarn 2` à cause de l'espace**, donc on compile dans une copie :

```bash
B=/tmp/rahla-build
rsync -a --delete --exclude /node_modules --exclude /android --exclude /ios "/Users/safraououssema/Downloads/Quarn 2/mobile/" $B/
ln -sfn "/Users/safraououssema/Downloads/Quarn 2/mobile/node_modules" $B/node_modules
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
cd $B && CI=1 npx expo prebuild --platform android --no-install --clean
cd android && ./gradlew app:assembleRelease -PreactNativeArchitectures=arm64-v8a
cp app/build/outputs/apk/release/app-release.apk ~/Downloads/Rahla-test-$(date +%F).apk
```

Pour vérifier que l'APK contient la bonne URL :

```bash
unzip -p ~/Downloads/Rahla-test-*.apk assets/index.android.bundle | LC_ALL=C grep -a -o "rahlaapp\.[a-z0-9.]*"
```

Dernier APK : `~/Downloads/Rahla-test-2026-11-03.apk`. Il pointe sur l'URL Funnel et ne fonctionnera qu'une fois la section 9 faite.

## 12. Version web (même adresse que l'API)

La version web est l'app mobile compilée pour le navigateur (`mobile/`, react-native-web) : mêmes écrans, mêmes comptes, mêmes données. Le backend la sert lui-même quand `WEB_DIR` est défini, sur la même adresse que l'API (`https://rahlaapp.tail015a17.ts.net/`) : pas de CORS à configurer, rien à ajouter à Funnel. Sans `WEB_DIR`, rien ne change.

Ce qui n'existe que dans l'app Android : rappels et adhan (un navigateur ne peut pas programmer de notification), widgets, Qibla en réalité augmentée, téléchargement de l'audio hors ligne. La version web affiche « Disponible dans l'application Rahla pour Android » à leur place.

Compiler sur le Mac (l'URL de l'API vient de `mobile/.env`, donc l'adresse Funnel) :

```bash
cd "/Users/safraououssema/Downloads/Quarn 2/mobile"
npm run build:web          # résultat dans mobile/dist (environ 4 Mo de JS, 1 Mo compressé)
rsync -a --delete dist/ rahlaapp@rahlaapp.tail015a17.ts.net:~/rahla-web/
```

Toujours passer par `npm run build:web` : il vide le cache de Metro, sinon un changement de `EXPO_PUBLIC_BACKEND_URL` n'est pas pris en compte.

Une seule fois sur le Pi, après avoir déployé un backend qui contient `internal/app/webapp.go` (section 8) :

```bash
echo "WEB_DIR=/home/rahlaapp/rahla-web" >> ~/Quarn-2-backup/backend/.env
sudo systemctl restart rahla-api
sudo journalctl -u rahla-api -n 20 --no-pager | grep "web app"    # "serving the web app"
```

Ensuite, une nouvelle version web = `npm run build:web` + le `rsync`, sans redémarrer le service : `index.html` n'est jamais mis en cache, les fichiers JS ont un nom qui change à chaque version.

Vérifier : `https://rahlaapp.tail015a17.ts.net/` ouvre l'app, `https://rahlaapp.tail015a17.ts.net/quran/surah/2` aussi (une page rechargée reste sur la même page), et `/health` répond toujours en JSON.

## 13. Commandes utiles

```bash
sudo systemctl status rahla-api          # état du service
sudo journalctl -u rahla-api -f          # logs en direct
df -h && free -h                         # espace disque et mémoire
pg_dump -U quarn_user -h localhost quarn_db | gzip > ~/backup_$(date +%F).sql.gz   # sauvegarde de la base
```
