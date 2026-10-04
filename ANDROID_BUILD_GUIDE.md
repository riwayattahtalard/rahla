# 🤖 Android Build & Stabilization Guide

This guide documents the specific configuration required to build the Quran mobile application APK on macOS. Follow these steps to ensure a stable, production-ready build.

## 🛠 Prerequisites
- **Android Studio:** Jellyfish or newer.
- **JDK:** Use the **Embedded JDK** provided by Android Studio.
- **Node:** v18 or newer.

## 📦 Dependency Stack
- **Expo SDK:** 54 · **React Native:** `0.81.5`
- **Kotlin:** `2.0.21` · **Gradle:** `8.14.3`
- **New Architecture:** disabled (`newArchEnabled=false`), see "Moving to the New Architecture" below.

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
`newArchEnabled=false` and Kotlin `2.0.21` are now set by `app.json` (`newArchEnabled` and the
`expo-build-properties` plugin), so `prebuild --clean` produces them: nothing to edit by hand.
The old architecture is currently required by the home-screen widgets
(`react-native-android-widget` is pinned to **0.17.3**: later versions only support the New Architecture
and crash the widget's background task with "enableBridgelessArchitecture FeatureFlag must be set").

### Home-screen widgets
Three widgets (streak, next prayer, verse of the day) are declared in `app.json`; `prebuild` generates
their Android classes. After adding or changing a widget, run `npx expo prebuild --platform android --clean`
again and rebuild. To test: long-press the home screen → Widgets → search "Quran".

### Testing against the local backend
Create `mobile/.env` with `EXPO_PUBLIC_BACKEND_URL=http://<your Mac's IP>:8080` (`ipconfig getifaddr en0`),
the phone on the same Wi-Fi, then `npx expo start --dev-client --clear`. Debug builds allow plain HTTP;
release builds need HTTPS.

### 3. Generate the Release APK
1. Open the `mobile/android` folder in **Android Studio**.
2. Click **"Sync Project with Gradle Files"**.
3. Select **Build Variants** (bottom left) and set `:app` to `release`.
4. Click **Build > Build Bundle(s) / APK(s) > Build APK(s)**.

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

## Moving to the New Architecture (required before Expo SDK 55)
SDK 54 is the last Expo SDK with the old architecture, and `expo-av` goes away in SDK 55.
Checked on 2026-10-04 with a debug build (`newArchEnabled=true`) on the Android emulator:
it builds, and Home, the tabs, the Quran reader (scroll, highlight, verse actions), sharing a verse
as an image, the Path, the recitation screen (microphone and speech recognition start), Qibla
and guest mode work. `react-native-view-shot` logs a non-fatal "Expected to run on UI thread"
warning when capturing.

Still to do before switching `newArchEnabled` to `true` in `app.json`:
1. Upgrade `react-native-android-widget` past 0.17.3 (later versions require the New
   Architecture) and check the three widgets on a real launcher.
2. On a real phone: audio playback in the background, recitation with a real voice, the kids'
   text-to-speech, notifications.
3. Then Reanimated can move to v4 and `expo-av` to `expo-audio` / `expo-video`.
