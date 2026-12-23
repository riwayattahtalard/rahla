# Revue technique — 12 novembre 2026

Bilan complet du projet (backend, mobile, admin, déploiement, tests, sécurité) et plan
d'action priorisé. État mesuré ce jour, sur la branche `main`.

## Verdict

Le code est sain : backend en couches et testé, mobile sans warning de lint, i18n
complète (908 clés alignées en / fr / ar), cache hors ligne, export RGPD, suppression
de compte. Les risques réels sont autour du code : sauvegardes, hébergement de l'audio,
dépendances npm, et quelques blocages humains. **Geler les fonctionnalités jusqu'à la
fin de la phase 1.**

| Contrôle | Résultat le 2026-11-12 |
|---|---|
| Backend `go build`, `go vet`, `go test ./...` | OK, 28 fichiers de tests |
| Mobile `expo lint --max-warnings 0` | 0 warning |
| Mobile `npm test` | 108 tests OK |
| Clés i18n en / fr / ar | 908 / 908 / 908 |
| `npm audit --omit=dev` mobile | 1 critique, 11 high, 16 moderate (avant correction) |
| `npm audit --omit=dev` admin | 1 high (follow-redirects via axios) |
| `expo-doctor` | eas-cli dans les deps, expo-asset en retard d'un patch |
| Tests d'intégration SQL (repositories) | 0, aucun job Postgres en CI |

## 1. À corriger

### P0 — perte de données ou publication bloquée

- **Aucune sauvegarde automatique sur le Pi.** `deploy/backup.sh` est écrit pour Docker.
  Sur le Pi natif il n'existe qu'une commande `pg_dump` manuelle. La base contient la
  progression réelle depuis le 24 octobre. Il faut : timer systemd quotidien, copie hors
  site (rclone), dossier `uploads/` inclus, test de restauration documenté.
  → `deploy/install-pi-backup.sh`.
- **L'audio (4,9 Go) est servi par le Pi à travers Tailscale Funnel.** URL `ts.net` non
  maîtrisée, trafic relayé par Tailscale, une sourate pèse plus de 100 Mo. Migrer les
  fichiers vers un stockage objet avec CDN (Cloudflare R2 ou Bunny) et mettre à jour les
  URLs en base. L'API peut rester sur le Pi.
- **Installation à neuf impossible.** Sur une base vide, `0000_baseline` échouait
  (`relation "users" does not exist`) parce que `init.sql` n'était appliqué que par
  l'entrypoint Docker. → `init.sql` est désormais embarqué et appliqué par le binaire
  avant les migrations numérotées.
- **Blocages humains** (détail dans `LANCEMENT.md`) : domaine, e-mail de contact
  (`PRIVACY_CONTACT` vide), jeton Mailtrap (sans lui aucun code ne part), `eas login`,
  compte Play, public cible, vidéo du service au premier plan, compte démo en production.

### P1 — avant ou juste après le lancement

- **Dépendances vulnérables.** Mobile : tout a un correctif sauf postcss (outil de build) ;
  `query-string` via `@react-navigation/core` est utilisé au runtime. Admin : axios.
  Retirer `eas-cli` des dépendances du projet.
- **Durcissement serveur.** Fiber sans `ReadTimeout` / `IdleTimeout`, arrêt sans délai,
  pas d'en-têtes de sécurité sur le Pi (le Caddyfile n'y est pas utilisé). → helmet,
  timeouts, `ShutdownWithTimeout`. Vérifier `ALLOWED_ORIGINS` sur le Pi.
- **Tests déséquilibrés.** 23 repositories SQL sans test contre une vraie base. Ajouter un
  job CI avec un service Postgres : migrations sur base vide + tests de repository.
- **Supervision locale seulement.** Le watchdog ne prévient personne si le Pi est éteint.
  Ajouter un moniteur externe gratuit sur `/health` (UptimeRobot, Better Stack) avec
  alerte e-mail.

### P2 — dette à planifier

- Trois guides de déploiement contradictoires (`DEPLOYMENT.md` VPS Docker,
  `RUNNING_GUIDE.md` Pi 3 Docker, `PI_DEPLOYMENT_GUIDE.md` Pi 5 natif) : n'en garder qu'un.
- Onze scripts Node à la racine de `backend/` avec le mot de passe de dev en dur, plus
  `legacy-sql/` : déplacer dans `backend/tools/`.
- `database_backup.sql` (18 Mo, données utilisateurs) traîne dans le dossier de travail.
- Mobile : version `v1.0` en dur dans les réglages (lire `expo-application`), chaînes
  bilingues en dur dans `ErrorBoundary`, 27 `console.log`, pas de `linking` (invitations
  de cercle, versets partagés, réinitialisation), `locales.js` 2714 lignes dans un fichier,
  `QuranReaderScreen.js` 1031 lignes.
- Admin : jetons en `localStorage`, zéro test, pas de lint en CI, aucun déploiement prévu
  sur le Pi (décider : derrière Caddy sur un sous-domaine, ou local contre l'API de prod).
- Sessions : refresh token sans état, 7 jours, sans rotation ; révocation globale seulement.
- L'endpoint admin de synchronisation des traductions lance `node` en sous-processus.
- Contenu : adhkar à vérifier en prod (LANCEMENT §A.10), récits des prophètes à faire
  relire par un savant.

## 2. Plan par phases

| Phase | Contenu | Effort code | Dépend de toi |
|---|---|---|---|
| 0. Cette semaine | Commit en cours. Sauvegardes Pi + hors site + test de restauration. `npm audit fix`, `expo install --check`, retirer eas-cli, bump axios. Helmet + timeouts Fiber. `init.sql` embarqué. Moniteur externe. `UIBackgroundModes: audio` iOS. | 2 jours | Compte UptimeRobot, exécuter le script de sauvegarde sur le Pi |
| 1. Avant soumission Play | Domaine. Audio migré vers R2/Bunny, URLs en base. API sur un sous-domaine stable. `PRIVACY_CONTACT` + `sync-privacy`. Mailtrap testé en prod. Compte démo en prod. Rebuild AAB. Checklist appareil réel (micro, boussole, audio écran verrouillé, alarmes exactes). | 2 jours | Domaine, e-mail, Mailtrap, EAS, compte Play, audience, vidéo |
| 2. Pendant le test fermé | Job CI Postgres + tests repositories. `locales.js` découpé par langue + test de parité. Deep links. Version lue depuis l'app. Nettoyage racine backend, un seul guide de déploiement. Lint admin en CI, décision déploiement admin. Adhkar vérifiés en prod. | 4 jours | Relecture savante des récits |
| 3. Après lancement | Rotation des refresh tokens par appareil. Push FCM pour les cercles. iOS : Sign in with Apple, widgets, build EAS. Tajwid à partir d'un jeu de données validé. Hadiths. Adhan du Fajr. Admin React 19 / Vite 7 / Tailwind 4. | Par lot | Compte Apple, licences |

## 3. À ne pas toucher

Architecture backend en couches avec conteneur unique ; trio `get / send / fire` de
l'API mobile ; cache hors ligne limité au contenu non personnel ; refresh partagé entre
appels concurrents ; codes HMAC pour reset et vérification ; suppression de compte avec
mot de passe ; export RGPD ; migrations embarquées en ordre strict ; CI backend avec
staticcheck et govulncheck.

## Notes

- Le mode enfants rend le choix du public cible structurant : si les moins de 13 ans sont
  inclus, revoir la collecte d'événements sur les profils enfants avant la déclaration de
  sécurité des données.
- Le module alphabet est bien enregistré dans la navigation (une ancienne note le disait
  « non connecté »).

## Journal d'application

- 2026-11-12 : phase 0 démarrée (voir les commits du jour).
- 2026-12-23 : phase 2 en grande partie faite (commits locaux du jour) : `locales.js` découpé + test de parité, version lue depuis l'app, écran d'erreur traduit, `console.log` seulement en dev, liens profonds natifs + App Links, scripts backend dans `backend/scripts/` sans mot de passe, un seul guide de déploiement, admin : jetons hors `localStorage`, lint et tests en CI, `QuranReaderScreen` allégé. Phase 3 : rotation des refresh tokens par appareil (sessions), tajwid en couleurs, adhan du Fajr, structure hadiths (sans contenu). Restent : job CI Postgres + tests de repositories, push FCM, iOS.
