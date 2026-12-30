# UniResearch BD — Android APK (Capacitor)

Official Android mobile app wrapping the UniResearch BD platform with native Android capabilities:
- **Push & Local Notifications** (`@capacitor/push-notifications`, `@capacitor/local-notifications`)
- **Fingerprint / Biometric Login** (`@capgo/capacitor-native-biometric`)
- **Native Camera Capture** (`@capacitor/camera`)
- **Dynamic Server URL Switcher** (connect to local Wi-Fi or live Vercel production URL without rebuilding)

## Installable APK
Download and install `UniResearch-BD-v1.0.apk` directly on any Android 7.0+ (API 24+) device.

## Rebuild Locally
```bash
npm install
npx cap sync android
cd android && ./gradlew assembleDebug
```
