# 🤖 Android Build & Stabilization Guide

This guide documents the specific configuration required to build the Quran mobile application APK on macOS. Follow these steps to ensure a stable, production-ready build.

## 🛠 Prerequisites
- **Android Studio:** Jellyfish or newer.
- **JDK:** Use the **Embedded JDK** provided by Android Studio.
- **Node:** v18 or newer.

## 📦 Dependency Stack
- **Expo SDK:** 54 · **React Native:** `0.81.5`
- **Kotlin:** `2.0.21` · **Gradle:** `8.14.3`
- **New Architecture:** enabled (`newArchEnabled=true`) · Reanimated 4.1 · `react-native-android-widget` 0.22 · `expo-audio`

---

## 🚀 How to Build the APK

### 1. Clean the Environment
If you experience "Module not found" or "Metro" errors, run the "Nuclear Reset":
```bash
cd mobile
pkill -9 node
rm -rf node_modules package-lock.json
npm install
npx expo prebuild --platform android --clean
```

### 2. Stability settings (automatic)
`newArchEnabled=true` and Kotlin `2.0.21` are set by `app.json` (`newArchEnabled` and the
`expo-build-properties` plugin), so `prebuild --clean` produces them: nothing to edit by hand.
The New Architecture is required by `react-native-android-widget` ≥ 0.18 and Reanimated 4.

### Home-screen widgets
Three widgets (streak, next prayer, verse of the day) are declared in `app.json`; `prebuild` generates
their Android classes. After adding or changing a widget, run `npx expo prebuild --platform android --clean`
again and rebuild. To test: long-press the home screen → Widgets → search "Quran".

### Testing against the local backend
Create `mobile/.env` with `EXPO_PUBLIC_BACKEND_URL=http://<your Mac's IP>:8080` (`ipconfig getifaddr en0`),
the phone on the same Wi-Fi, then `npx expo start --dev-client --clear`. Debug builds allow plain HTTP, and so do test APKs from step 4;
release builds need HTTPS.

### 3. Generate the Release APK
1. Open the `mobile/android` folder in **Android Studio**.
2. Click **"Sync Project with Gradle Files"**.
3. Select **Build Variants** (bottom left) and set `:app` to `release`.
4. Click **Build > Build Bundle(s) / APK(s) > Build APK(s)**.

### 4. Test APK for a phone (command line, recommended)
The way every test APK since 2026-10-08 was built. One command, about 10 min the first time
(Gradle cache makes later builds much faster):
```bash
mobile/scripts/build-test-apk.sh                 # → ~/Downloads/Rahla-test-<date>.apk
mobile/scripts/build-test-apk.sh ~/Downloads/x.apk   # custom output name
```

Before building:
1. **Backend URL** — the APK uses `EXPO_PUBLIC_BACKEND_URL` from `mobile/.env`, baked in at build
   time. Today: `http://rahlaapp.local:8080` (the Raspberry Pi, 192.168.1.237). For the Docker backend
   on the Mac use `http://<ipconfig getifaddr en0>:8080` instead.
2. **Check it answers**: `curl http://rahlaapp.local:8080/health` → `200`.
3. **Commit or not** — the build uses the working tree, so uncommitted edits in `mobile/` are included.

What the script does:
1. Copies `mobile/` to a temp folder (without `node_modules`, `android`, `ios`) and symlinks
   `node_modules`, so your own `mobile/android` and `app.json` stay untouched.
2. In the copy only, sets `usesCleartextTraffic: true` in the `expo-build-properties` plugin, so the
   release build may call a plain `http://` backend.
3. `CI=1 npx expo prebuild --platform android --no-install`.
4. `./gradlew app:assembleRelease -PreactNativeArchitectures=arm64-v8a` with Android Studio's JDK
   (`/Applications/Android Studio.app/Contents/jbr/Contents/Home`).
5. Copies `app-release.apk` to the output path.

After building:
- If the JS looked unchanged, Gradle may reuse the old bundle. To confirm a change is inside:
  `unzip -p <apk> assets/index.android.bundle | grep -ac "<a string from your change>"`.
- Install: send the APK to the phone and open it (allow "install unknown apps").
- On the phone's browser, open `<backend URL>/health`: if it doesn't load, the app can't connect either.
- New features with server code (e.g. stories) also need the backend on the Pi redeployed.

Limits: arm64 phones only, signed with the debug key — for testing, never for the Play Store
(the store build is `eas build --profile production`, HTTPS backend).

---

## 🎙 Voice Recognition & Permissions
The app uses `expo-speech-recognition`. 
- **Important:** This feature **will not work in Expo Go**. You must use the generated APK.
- **Permissions:** The app will prompt for Microphone and Speech Recognition permissions on the first attempt.
- **Fallback:** If permissions are denied, a "Skip for now" button appears in the exercise screens to prevent the user from getting stuck.

## ⚠️ Troubleshooting

### "Invalid Gradle JDK configuration"
In Android Studio, always select **"Use Embedded JDK"**. This ensures the Java version matches the Gradle expectations.

### "metro/src/lib/TerminalReporter" not found
This is a cache issue. Run the "Nuclear Reset" commands mentioned in Step 1.

### "Execution failed for task ':expo-modules-core:generatePCH'"
This C++ error came with Expo SDK 52 and the New Architecture. It no longer happens on SDK 54:
a debug build with `newArchEnabled=true` succeeded on 2026-10-04 (macOS, 4 min 39 s).

## New Architecture (since 2026-10-04)
The app runs on the New Architecture, ready for Expo SDK 55 (which drops the old one and `expo-av`).
Checked on the Android emulator with a debug build: Home, the tabs, the Quran reader (playback,
verse and word highlight, word audio), the media notification with play/pause and seek, the
"Next prayer" and "Streak" widgets on the launcher (react-native-android-widget 0.22), the adhkar
reader (audio repeats and moves to the next dhikr), Qibla, guest mode. `react-native-view-shot`
logs a non-fatal "Expected to run on UI thread" warning when capturing.

Still to check on a real phone: audio with the screen locked for a long time, recitation with a
real voice, the kids' text-to-speech, notifications at the exact time, the compass.
