# Ce qui reste à faire de ton côté

Tout ce qui pouvait être fait dans le code est fait. Ce qui reste demande un
compte, un achat, une décision ou un contenu sous licence. Pour chaque point,
ce qu’il faut faire et où mettre le résultat. État au 2026-10-08, section R ajoutée le 2026-11-28.

## A. Indispensable pour sortir sur Android

| # | Quoi | Où le mettre | Pourquoi c'est bloquant |
|---|---|---|---|
| 1 | **Acheter un domaine** (ex. `rahla.app`) | DNS → `api.`, `admin.` et la racine vers le serveur | l'app de production refuse ngrok et les IP locales |
| 2 | **Serveur de production** : le Pi tourne (`PI_DEPLOYMENT_GUIDE.md`) ; il reste à le passer sur le domaine et à sortir l'audio vers un stockage avec CDN | `PI_DEPLOYMENT_GUIDE.md` | l'adresse `ts.net` et l'audio servi par le Pi ne tiendront pas la charge du Ramadan |
| 3 | **E-mail de contact public** (ex. `contact@<domaine>`) | `PRIVACY_CONTACT` dans `mobile/src/screens/PrivacyScreen.js`, puis `node landing/tools/sync-privacy.mjs` | exigé par Google pour la politique de confidentialité |
| 4 | **Mailtrap** : compte, domaine d'envoi vérifié (enregistrements DNS donnés par Mailtrap), jeton API d'envoi | `deploy/.env` : `MAILTRAP_TOKEN`, `MAILTRAP_SENDER_EMAIL` (ex. `no-reply@<domaine>`), `MAILTRAP_SENDER_NAME=Rahla` | sans eux, personne ne reçoit le code de confirmation ni celui de réinitialisation du mot de passe (vérifié : en local, Mailtrap répond 401) |
| 5 | **Compte Expo** : `npx eas-cli login` puis `npx eas-cli init` dans `mobile/` | `extra.eas.projectId` écrit dans `app.json` (à committer) | les builds de production passent par EAS |
| 6 | **Compte développeur Google Play** (25 $) | — | compte personnel : test fermé de 14 jours avec 12 testeurs avant la production |
| 7 | **Décider le public cible** : 13 ans et plus, ou inclure les enfants (programme Familles) | Play Console → Public cible | voir `store/android/play-console.md`, section « Public cible » |
| 8 | **Filmer la vidéo du service au premier plan** (30 s : sourate → ▶ → écran d'accueil → l'audio continue → écran verrouillé avec les commandes) | YouTube « non répertoriée », lien dans Play Console | formulaire obligatoire depuis la lecture écran verrouillé ; textes à coller dans `store/android/play-console.md` |
| 9 | **Compte de démo pour les examinateurs Google** sur le serveur de production, avec de la progression et **l'e-mail confirmé** | Play Console → Accès à l'application | sinon refus à l'examen |
| 10 | **Vérifier le contenu des adhkar en production** | panneau admin → Azkar | dans la base locale, « Matin » et « Soir » n'ont que 2 adhkar et des références fausses (Ayat al-Kursi attribué à « ربنا ولك الحمد ») |

## B. Prêt dans le code, à activer quand tu veux

### Connexion avec Google
Le code est en place des deux côtés et reste **éteint** tant que les identifiants
manquent (le bouton n'apparaît pas, le serveur refuse).

1. [Google Cloud Console](https://console.cloud.google.com/) → nouveau projet « Rahla ».
2. *API et services → Écran de consentement OAuth* : externe, nom « Rahla », e-mail
   d'assistance, domaine, liens vers la politique de confidentialité et les conditions.
3. *Identifiants → Créer un ID client OAuth → Application Web* → copier l'ID
   (`…apps.googleusercontent.com`) :
   - serveur : `GOOGLE_CLIENT_IDS=<cet ID>` dans `deploy/.env` ;
   - app : `npx eas-cli env:create --environment production --name EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID --value <cet ID> --visibility plaintext`.
4. *Créer un ID client OAuth → Android* : package `app.rahla` + l'empreinte **SHA-1**
   de la clé de signature. Il en faut une par clé : celle d'EAS
   (`npx eas-cli credentials`) et celle de Google Play (*Play Console → Test et
   publication → Intégrité de l'application → Signature de l'application*).
5. Reconstruire l'app.

Sécurité déjà gérée : un compte e-mail existant jamais confirmé, éventuellement
créé par quelqu'un d'autre avec ton adresse, perd son mot de passe et ses sessions
quand le vrai propriétaire se connecte avec Google. Un compte Google sans mot de
passe se supprime en tapant « SUPPRIMER ».

Sur Android, la fenêtre de choix du compte vient de Credential Manager (méthode
recommandée par Google, module `mobile/modules/google-id`), pas de l'ancienne API
Google Sign-In que Google retire. Testé sur l'émulateur avec un faux identifiant :
la fenêtre s'ouvre, l'annulation et l'absence de compte sont gérées.

Sur iPhone, plus tard : ce module n'existe que pour Android, il faudra son
équivalent iOS, et Apple impose « Se connecter avec Apple » dès qu'on propose Google.

### Liens qui ouvrent l'app (Android App Links)
Les invitations de cercle partagées contiennent maintenant un lien `https://<serveur>/circles?join=CODE`.
Sans réglage, il ouvre la version web. Pour qu'il ouvre l'app : mettre dans le `.env` du serveur
`ANDROID_CERT_SHA256=<empreinte EAS>,<empreinte Google Play>` (section 6 de `PI_DEPLOYMENT_GUIDE.md`).
À refaire au passage sur le domaine : l'app déclare l'hôte de `EXPO_PUBLIC_BACKEND_URL` au build.

## C. Il me faut un contenu ou une décision de ta part

| Sujet | Ce qu'il faut | Ce que je ferai ensuite |
|---|---|---|
| **Adhan du Fajr** (fait le 23/12) | **l'écouter** : enregistré en direct à la mosquée de Malmö (CC BY 3.0, crédit affiché), contenu vérifié par Whisper mais pas à l'oreille | s'il ne convient pas, un autre enregistrement libre de droits ; `mobile/scripts/build_adhan_fajr.py` le prépare. Nouveau build natif nécessaire |
| **Tajwid en couleurs** (fait le 23/12, désactivé par défaut) | **le faire relire par un enseignant de tajwid** avant d'en parler : données cpfair/quran-tajweed (CC BY 4.0) transposées sur notre texte, 60 014 annotations, 43 écartées (lettres laissées sans couleur) | corriger d'après ses remarques ; il faut le déployer (migration 0025) |
| **Hadiths** (code fait le 23/12, aucun contenu) | **choisir une source dont les conditions permettent de publier** (texte arabe, traductions, grades) : les jeux de données ouverts trouvés (fawazahmed0/hadith-api) ont des traductions anglaises sous droits et des françaises d'origine inconnue. [sunnah.com](https://sunnah.com/developers) : clé d'API à demander. Puis relecture par un savant | convertir la source au format de `backend/scripts/import_hadiths.js`, importer ; tu publies dans l'admin (onglet Hadiths) |
| **Autres langues** | pour l'interface : un traducteur natif par langue (≈ 850 textes chacune) ; pour les traductions du Coran : vérifier les conditions de chaque traduction | ajouter les fichiers de langue et le choix dans les réglages |
| **Notifications push** (serveur → téléphone, ex. « nouveau devoir dans ton cercle ») | dire si tu le veux ; il faudra un projet Firebase (`google-services.json`) et la clé FCM v1 déposée dans EAS | coder l'enregistrement des appareils et les envois ; mettre à jour « Sécurité des données » (identifiant d'appareil) |
| **iPhone** | compte Apple Developer (99 $/an) | build iOS avec EAS, « Se connecter avec Apple », fiche App Store, widgets iOS (seuls les widgets Android existent) |

## D. À vérifier sur un vrai téléphone

L'émulateur n'a ni vrai micro, ni boussole, ni carte SIM. À tester avant la sortie :
la récitation avec une vraie voix, la boussole de la Qibla, l'audio écran verrouillé
pendant une longue sourate, l'autorisation « Alarmes et rappels » (écran Prière),
la voix du mode enfants, et la fenêtre d'avis Play Store (elle n'apparaît que pour
une app installée depuis le Play Store).

## R. Ramadan 1448 (début attendu le 8 ou le 9 février 2027)

Le code est en place et déployé sur le Pi. Ce qui suit se fait dans le
panneau admin, onglet **Ramadan** (`cd admin && VITE_API_URL=https://rahlaapp.tail015a17.ts.net/api npm run dev`).

| Quand | Quoi | Pourquoi |
|---|---|---|
| Avant le test fermé | **Faire relire les trois invocations** de `mobile/src/content/ramadanDuas.js` (texte arabe, voyelles, références, traductions) par un enseignant | texte religieux : ne pas publier sans relecture |
| Dès qu'elle est connue | **Zakat al-Fitr par pays** (montant par personne + source : CFCM, ministère des Affaires religieuses…) | l'app n'affiche jamais un montant inventé ; sans valeur, l'utilisateur tape celui de sa mosquée |
| Le soir du 7 février 2027 | **Début du Ramadan** : ligne `*` (tous les pays) + une ligne par pays qui diffère (FR, TN, MA, DZ…), mois 9, année 1448 | l'app décale son calendrier dans l'heure ; une date à plus de 3 jours du calcul est refusée |
| Le même soir | **Annonce** « Le Ramadan commence demain », une par langue | arrive sous forme de notification (15 min à quelques heures) et en bandeau sur l'accueil |
| Le soir du 29 Ramadan | **Début de Chawwal** (mois 10) par pays, puis l'annonce de l'Aïd | arrête les rappels de suhoor le jour de l'Aïd |
| Du 15 janvier au 15 mars | **Fiche Play Store « saison Ramadan »** (titre, description courte, bloc en tête) | textes prêts dans `store/android/listing.md` |

Sauvegardes du Pi : installées le 29 novembre (chaque nuit à 3 h 30, 14 jours dans
`/var/backups/rahla`, base + uploads). Restent à faire : une **copie hors du Pi**
(`sudo apt install rclone && rclone config`, puis `OFFSITE_REMOTE` dans
`/etc/rahla-backup.conf`) — sans elle, une carte SD morte emporte aussi les
sauvegardes — et un **test de restauration** (procédure en tête de
`deploy/install-pi-backup.sh`).
