# Play Console — réponses et étapes de publication (Android)

Réponses aux formulaires de *Play Console → Règles et programmes → Contenu de
l'application*, vérifiées dans le code le 2026-09-27, mises à jour le 2026-10-08
(lecture audio sur l'écran verrouillé, alarmes exactes, notes sur les versets,
vérification de l'e-mail). Si une fonctionnalité
change (nouvelle permission, nouveau service tiers), mettre à jour ce fichier,
`mobile/src/screens/PrivacyScreen.js` puis `node landing/tools/sync-privacy.mjs`.

## 1. Avant de commencer

| Élément | État |
|---|---|
| Compte développeur Google Play (25 $, une fois) | à créer — compte **personnel** : test fermé obligatoire (12 testeurs, 14 jours) avant la production |
| Package | `app.rahla` (définitif après le premier envoi) |
| Domaine | à acheter (ex. `rahla.app`) → `api.`, `admin.` et racine (landing) |
| Serveur de production | Raspberry Pi 5, voir `PI_DEPLOYMENT_GUIDE.md` |
| E-mail de contact public | à définir (ex. `contact@<domaine>`) → `PRIVACY_CONTACT` dans PrivacyScreen.js puis resynchroniser |
| Compte Expo | `npx eas-cli login` (une fois, interactif) |

## 2. Construire et envoyer l'AAB

```bash
cd mobile
npx eas-cli login                       # une fois
npx eas-cli init                        # lie le projet (écrit extra.eas.projectId dans app.json — à committer)
npx eas-cli env:create --environment production --name EXPO_PUBLIC_BACKEND_URL \
  --value https://api.<domaine> --visibility plaintext
npx eas-cli build --platform android --profile production
```

- Le build **échoue exprès** si `EXPO_PUBLIC_BACKEND_URL` manque, n'est pas en
  https ou pointe vers ngrok / une IP locale (`scripts/check-release-env.js`).
- La clé de signature est créée et gardée par EAS ; Google re-signe l'app
  (Play App Signing). `versionCode` s'incrémente tout seul.
- **Premier envoi : à la main** dans Play Console (glisser l'`.aab`). Ensuite
  `npx eas-cli submit --platform android --profile production` envoie en piste
  *interne* en brouillon (demande une clé de compte de service Google).

## 3. Fiche Play Store

Textes et visuels : [listing.md](listing.md), `icon-512.png`,
`feature-graphic.png`, `screenshots/`.

## 4. Contenu de l'application

### Politique de confidentialité
`https://<domaine>/privacy.html`

### Accès à l'application
« Toutes ou certaines fonctionnalités sont restreintes » → fournir un compte de
test **sur le serveur de production** (les examinateurs de Google l'utilisent) :
e-mail + mot de passe d'un compte de démo avec de la progression, **e-mail
déjà confirmé** (sinon une carte « Confirmez votre e-mail » s'affiche sur
l'accueil). Préciser :
« Mode enfants : Réglages → Espace enfants ; code parental = la question de calcul affichée. »

### Annonces
Non, l'application ne contient pas d'annonces.

### Classification du contenu (questionnaire IARC)
- Catégorie : *Référence, actualités ou éducation*.
- Violence, sexualité, langage grossier, substances, jeux d'argent : **non**.
- Les utilisateurs peuvent-ils interagir ou échanger du contenu ? **Oui** (cercles :
  les membres voient le nom, l'activité et les réflexions).
- Partage de la position avec d'autres utilisateurs : **non**.
- Achats numériques : **non**.
→ Résultat attendu : PEGI 3 / Tout public (avec la mention « Interactions entre utilisateurs »).

### Public cible — ⚠️ décision à prendre
Le mode enfants rend l'app **attrayante pour les enfants**. Deux options :

1. **Tranches 13 ans et plus uniquement** (recommandé pour la première version) :
   l'app est utilisée par des adolescents et des adultes ; l'Espace enfants est
   un outil *pour les parents*, utilisé sur leur compte. Répondre honnêtement
   « Oui, l'app pourrait involontairement attirer les enfants » si Google le
   demande, et expliquer : pas de compte enfant, pas de pub, pas de social dans
   l'espace enfants, sortie protégée par un code parental.
   Risque : Google peut exiger le programme Familles s'il juge le contenu enfantin.
2. **Inclure les moins de 13 ans** : il faut alors respecter la *politique Familles* :
   pas de SDK publicitaire non certifié (on n'en a aucun ✓), pas de collecte
   d'identifiants auprès des enfants ✓, politique de confidentialité spécifique ✓
   (section « Enfants »), mais aussi : l'accès au micro, à la caméra et à la
   position doit être justifié et jamais demandé dans l'Espace enfants.
   Plus de contrôles à l'examen, mais cela ouvre la catégorie « Enfants ».

### Sécurité des données (Data safety)

**Collecte et partage**
- L'app collecte des données : **Oui**.
- Données partagées avec des tiers : **Non** (Mailtrap envoie les codes de
  confirmation et de réinitialisation pour notre compte = prestataire, pas un
  « partage »).
- Chiffrées en transit : **Oui** (HTTPS obligatoire en production).
- Suppression sur demande : **Oui** — dans l'app (Réglages → Supprimer mon compte)
  et `https://<domaine>/delete-account.html`.

**Types de données collectées**

| Catégorie Google | Type | Obligatoire ? | Finalités | Traitement |
|---|---|---|---|---|
| Informations personnelles | Nom | Obligatoire | Fonctionnement de l'app, gestion du compte | Lié à l'utilisateur |
| Informations personnelles | Adresse e-mail | Obligatoire | Gestion du compte | Lié |
| Informations personnelles | ID utilisateur | Obligatoire | Gestion du compte | Lié |
| Position | Position approximative (ville/pays) | Facultatif | Fonctionnement de l'app | Lié |
| Audio | Enregistrements vocaux | Facultatif | Fonctionnement de l'app | **Traitement éphémère** (transcrit en mémoire puis effacé) |
| Activité dans l'app | Interactions avec l'app (progression, séries, XP, révisions, dhikr, jours d'ouverture) | Obligatoire | Fonctionnement de l'app, Analyse | Lié |
| Activité dans l'app | Autre contenu généré par l'utilisateur (réflexions, cercles, notes sur les versets, texte reconnu) | Facultatif | Fonctionnement de l'app | Lié |
| Infos et performances de l'app | Journaux de plantage, Diagnostics | Obligatoire | Analyse (correction de bugs) | Lié si connecté |

**Non collecté** : position précise (calculs faits sur le téléphone), contacts,
photos/vidéos (caméra sans enregistrement), fichiers, calendrier, santé,
finances (les montants du calcul de la zakat restent sur le téléphone),
historique web, identifiants d'appareil / publicitaires (pas de jeton push
envoyé au serveur).

### Autres déclarations
- Application d'actualités : non · Santé : non · Application gouvernementale : non
- Services financiers : non · Suivi des contacts COVID : non
- Pas de localisation en arrière-plan, pas d'accès à tous les fichiers, pas de
  SMS/journal d'appels. Voir la liste ci-dessous.

### Services au premier plan — ⚠️ formulaire obligatoire
Depuis le passage à `expo-audio`, la récitation continue écran verrouillé avec
ses commandes (lecture/pause, avance/recul) : service `mediaPlayback`
(`FOREGROUND_SERVICE_MEDIA_PLAYBACK`). Play Console demande pour chaque type :
une description, l'impact si la tâche est retardée ou interrompue, un **lien
vers une vidéo** de démonstration, et le cas d'usage.

- Type : **Media playback** → cas d'usage « Media playback ».
- Description (à coller) : *"Rahla plays Quran recitations (whole surahs,
  memorisation repeats of verses). Playback continues when the user leaves the
  app or locks the screen, with play/pause and seek controls in the
  notification and on the lock screen. It only runs after the user presses
  play, and stops when they pause or close the player."*
- Impact (à coller) : *"If deferred or interrupted, the recitation the user is
  listening to stops in the middle of a verse, and a memorisation repeat loses
  its place."*
- Vidéo à filmer (30 s, YouTube « non répertoriée ») : ouvrir une sourate →
  ▶ → revenir à l'écran d'accueil du téléphone → l'audio continue → verrouiller
  → les commandes sont sur l'écran verrouillé → pause.

`expo-audio` déclare aussi un service `microphone` pour l'enregistrement en
arrière-plan, mais sans la permission `FOREGROUND_SERVICE_MICROPHONE` il ne
peut pas démarrer (on n'enregistre que l'app ouverte) : rien à déclarer pour
lui. Si Play Console le liste quand même, répondre qu'il n'est pas utilisé.

### Alarmes exactes
L'app demande `SCHEDULE_EXACT_ALARM` (pas `USE_EXACT_ALARM`, réservée aux
réveils et agendas) : refusée par défaut depuis Android 14, l'utilisateur
l'accorde lui-même depuis l'écran Prière (carte « Rappels à la minute près » → Autoriser). Sans
elle, les rappels arrivent avec un retard possible. Aucune déclaration n'est
prévue pour cette permission ; si Play Console en demande une : *"Prayer-time
alerts must fire at the exact prayer time; the user grants the permission from
the prayer times screen."*

## 5. Permissions Android (vérifiées dans le manifeste final)

| Permission | Pourquoi |
|---|---|
| INTERNET, ACCESS_NETWORK_STATE | API, audio, mode hors ligne |
| ACCESS_FINE / COARSE_LOCATION | horaires de prière et qibla, au premier plan uniquement |
| RECORD_AUDIO, MODIFY_AUDIO_SETTINGS | récitation (micro), lecture audio |
| CAMERA | qibla en réalité augmentée |
| POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED, VIBRATE, WAKE_LOCK | rappels de prière / révision / série |
| SCHEDULE_EXACT_ALARM | rappels de prière à l'heure exacte (accordée par l'utilisateur) |
| FOREGROUND_SERVICE, FOREGROUND_SERVICE_MEDIA_PLAYBACK | récitation écran verrouillé (voir le formulaire ci-dessus) |
| com.google.android.c2dm.permission.RECEIVE | ajoutée par expo-notifications (Firebase) ; inutilisée tant que les notifications push ne sont pas configurées |
| READ_APP_BADGE + permissions de badge des lanceurs | pastille sur l'icône (expo-notifications) |

Bloquées exprès (`android.blockedPermissions` dans app.json) : reconnaissance
d'activité, stockage externe, biométrie, superposition d'écran. Le service de
localisation en arrière-plan d'expo-location est retiré
(`plugins/withoutLocationService.js`).

## 6. Déroulé de la sortie

1. Test **interne** (jusqu'à 100 testeurs, sans examen long) : vérifier
   l'installation depuis le Play Store, la connexion au serveur de production,
   la récitation sur plusieurs téléphones.
2. Test **fermé** (compte personnel : ≥ 12 testeurs pendant 14 jours d'affilée).
3. Demande d'accès à la **production**, puis déploiement progressif (10 % → 50 % → 100 %).
