# 🤖 Android Build & Stabilization Guide

This guide documents the specific configuration required to build the Quran mobile application APK on macOS. Follow these steps to ensure a stable, production-ready build.

## 🛠 Prerequisites
- **Android Studio:** Jellyfish or newer.
- **JDK:** Use the **Embedded JDK** provided by Android Studio.
- **Node:** v18 or newer.

## 📦 Stable Dependency Stack
The project is locked to **Expo SDK 52** for maximum stability with React Native 0.76.
- **React Native:** `0.76.9`
- **Kotlin:** `2.0.21`
- **Gradle:** `8.10.2`
- **New Architecture:** Disabled (`newArchEnabled=false`)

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

### 2. Re-Apply Stability Locks
Every time you run `prebuild --clean`, you **must** verify these two files:

#### `android/gradle.properties`
Ensure these lines exist:
```properties
newArchEnabled=false
kotlinVersion=2.0.21
```

#### `android/build.gradle` (Top-level)
Ensure the Kotlin plugin has an explicit version:
```gradle
dependencies {
    classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:2.0.21")
}
```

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
This is a C++ compilation error on macOS. It is resolved by staying on **Expo SDK 52** and ensuring `newArchEnabled=false`.
