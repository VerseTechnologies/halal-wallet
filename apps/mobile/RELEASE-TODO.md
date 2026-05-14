# Halal Wallet — Release notes

## Debug APK build — verified working

The debug APK has been successfully built. Reproducing requires the workspace state as of commit-time:

**Artifact:** `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk`
**Size:** ~205 MB (debug + all 4 ABIs: arm64-v8a, armeabi-v7a, x86, x86_64)
**SHA-256:** `aedeca94cd91abf218c7fd004caf86d67b7288162863c07048aa076b21f79331`
**Package:** `com.zubbi.mobile`
**Version:** 0.1.0 (versionCode 1)
**Targets:** minSdk 24 (Android 7) / targetSdk 35 (Android 15)
**Permissions declared:** CAMERA, INTERNET, READ_EXTERNAL_STORAGE, RECORD_AUDIO, SYSTEM_ALERT_WINDOW

## Sideload to a device

```bash
adb install /Users/god/Developer/zubbi/apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk
```

For network-reachable API:
- Android emulator: API at `http://10.0.2.2:4000` (already set in `.env`).
- Physical device on the same Wi-Fi: replace `10.0.2.2` with the host machine's LAN IP in `apps/mobile/.env` and rebuild.

## Reproducing the build

```bash
cd /Users/god/Developer/zubbi/apps/mobile

# 1. Prebuild generates android/ from app.json
pnpm expo prebuild --platform android --no-install

# 2. Assemble
cd android
export JAVA_HOME=$(/usr/libexec/java_home -v 17)
export ANDROID_HOME=$HOME/Library/Android/sdk
./gradlew assembleDebug

# APK at: app/build/outputs/apk/debug/app-debug.apk
```

## Build prerequisites (already installed on this machine)

- **JDK 17** (Temurin) — `JAVA_HOME` set from `/usr/libexec/java_home -v 17`
- **Android SDK** — `ANDROID_HOME=$HOME/Library/Android/sdk`
  - platforms 31–36
  - build-tools 34.0.0 + 35.0.0
- **Android NDK 27.1.12297006** (required by RN 0.79.6 — pinned in `libs.versions.toml`)
  - Install if missing: `sdkmanager --install "ndk;27.1.12297006"` (~1 GB download, 2.4 GB on disk)
- **adb** for sideloading

## Known build-environment quirks that caused friction

1. **pnpm symlink layout breaks `expo-modules-autolinking`'s `require-from-string` loader.** It can't resolve `expo-modules-autolinking/exports` through pnpm's `.pnpm/` virtual store. The expo package's `react-native.config.js` returns `null` instead of `{ packageImportPath: 'import expo.modules.ExpoModulesPackage;' }`, and the fallback derives the (incorrect) `import expo.core.ExpoModulesPackage;` from the AndroidManifest package name.

   **Fix applied:** patched `node_modules/.pnpm/expo@53.0.27_…/node_modules/expo/react-native.config.js` to return the SDK 53 config statically without the broken require. Backup at `…/react-native.config.js.original`. If `pnpm install` ever regenerates the .pnpm store, re-apply.

2. **`react-native-worklets@0.7.4` was installed but duplicates `react-native-reanimated@3.17.5`'s bundled worklets** → R8 dex merge fails with `Type com.swmansion.worklets.AndroidUIScheduler$1 is defined multiple times`. The standalone `react-native-worklets` package is only needed by Reanimated 4.x+. Removed.

3. **Maven Central downloads** are required on first build (~250 MB of plugin + transitive deps). Network flakiness during the build will fail tasks like `:expo:extractDebugAnnotations`. On retry, Gradle's cache avoids re-downloading.

## App icon + splash

Real artwork in `apps/mobile/assets/`:
- `icon.png` — 1024×1024 RGBA — deep-teal background, gold "HW" monogram
- `adaptive-icon.png` — 1024×1024 RGBA — same emblem, safe-zone respected
- `splash.png` — 1284×2778 RGBA — branded splash

These are programmatic placeholders generated with PIL using the brand palette (deep teal `#0F766E`, gold `#D4A017`, off-white `#F8FAFC`). Replace with real artwork before a store-bound release build.

## Production / release build path

For a release build the next steps are:
1. Replace icon + splash with final artwork.
2. Generate a release keystore: `keytool -genkey -v -keystore release.keystore -alias zubbi -keyalg RSA -keysize 2048 -validity 10000`. Store in `apps/mobile/android/app/` and reference in `signingConfigs.release` in `android/app/build.gradle`.
3. Set `EXPO_PUBLIC_API_BASE_URL` in `.env` to the production API URL.
4. Build: `./gradlew bundleRelease` (for Play Store AAB) or `./gradlew assembleRelease` (for direct APK).
5. AAB at `app/build/outputs/bundle/release/app-release.aab`; APK at `app/build/outputs/apk/release/app-release.apk`.
