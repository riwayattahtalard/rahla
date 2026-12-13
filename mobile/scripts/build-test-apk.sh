#!/usr/bin/env bash
# Builds a standalone test APK (release, debug-signed, arm64, plain HTTP allowed)
# from a throwaway copy of mobile/, so mobile/android and app.json are never touched.
# Usage: mobile/scripts/build-test-apk.sh [output.apk]
# Emulator on a PC: ABIS=arm64-v8a,x86_64 mobile/scripts/build-test-apk.sh
set -euo pipefail

SRC="$(cd "$(dirname "$0")/.." && pwd)"
B="${BUILD_DIR:-${TMPDIR:-/tmp}/rahla-apk-build}/mobile"
OUT="${1:-$HOME/Downloads/Rahla-test-$(date +%F).apk}"

# 1. Copy the app (working tree, uncommitted edits included), without native folders
mkdir -p "$B"
rsync -a --delete --exclude /node_modules --exclude '/node_modules_*' \
  --exclude /android --exclude /ios "$SRC/" "$B/"
ln -sfn "$SRC/node_modules" "$B/node_modules"
cd "$B"

# 2. Allow plain HTTP so the APK can reach the LAN backend (only in the copy)
node -e '
const f="app.json",j=require("./"+f);
j.expo.plugins=j.expo.plugins.map(p=>Array.isArray(p)&&p[0]==="expo-build-properties"
  ?[p[0],{...p[1],android:{...(p[1]||{}).android,usesCleartextTraffic:true}}]:p);
require("fs").writeFileSync(f,JSON.stringify(j,null,2));'

# 3. Generate the native Android project
CI=1 npx expo prebuild --platform android --no-install

# 4. Build the release APK: Android Studio's JDK on macOS, JDK 17 on Linux
if [ "$(uname)" = Darwin ]; then
  export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
else
  export JAVA_HOME="${JAVA_HOME:-/usr/lib/jvm/java-17-openjdk-amd64}"
  export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
fi
cd android
./gradlew app:assembleRelease -PreactNativeArchitectures="${ABIS:-arm64-v8a}" --no-daemon

# 5. Copy it out
cp app/build/outputs/apk/release/app-release.apk "$OUT"
echo "APK: $OUT"
