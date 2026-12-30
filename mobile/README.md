# EventDZ Mobile

This folder adds iOS and Android apps for EventDZ. The first version is a native WebView shell, which is the fastest safe way to make all existing EventDZ functions available on both platforms without duplicating the Next.js product.

## Structure

- `ios/EventDZ.xcodeproj`: SwiftUI iOS app with `WKWebView`.
- `android`: Android app with a native `WebView` Activity.
- `docs/feature-map.md`: Web routes and native capabilities included in this mobile layer.

## Configure the web URL

Both apps default to `https://eventdz.amplify.app`.

- iOS: edit `EventDZWebURL` in `ios/EventDZ/Resources/Info.plist`.
- Android: pass `-PeventdzWebUrl=<url>` to Gradle (for example the preview site), or change the default in `android/app/build.gradle`.

For iOS simulator development, Debug builds default to `http://localhost:3000`. Start the website with `npm run dev` from the repo root before launching the iOS app. You can override this with an Xcode scheme environment variable named `EVENTDZ_WEB_URL`. The iOS app allows insecure HTTP only for `localhost` and `127.0.0.1` so local Next.js testing works without weakening production network security.

Use a reachable LAN URL for physical-device testing, for example `http://192.168.1.20:3000`. If you test HTTP on a LAN device, temporarily loosen the platform network security settings and switch them back before release.

## Run iOS

Open `ios/EventDZ.xcodeproj` in Xcode, choose the `EventDZ` scheme, then run on a simulator or device.

Command-line simulator build:

```sh
xcodebuild -project mobile/ios/EventDZ.xcodeproj -scheme EventDZ -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' build
```

For a real device or App Store build, set your Apple development team and production bundle identifier in Xcode.

## Run Android

Open `android` in Android Studio and let it sync Gradle. Then run the `app` configuration on an emulator or Android device.

Command-line build (Android Gradle Plugin 9.2.1, Gradle 9.4.1, compile SDK 37, target SDK 35). Android Studio's bundled Java works:

```sh
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
export ANDROID_HOME=~/Library/Android/sdk
cd mobile/android
gradle :app:assembleDebug -PeventdzWebUrl=https://eventdz.amplify.app
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

The APK lands in `app/build/outputs/apk/debug/`. Build output and `local.properties` are git-ignored.

## What "all functions possible" means here

The app exposes all functions already implemented in the website because the native shells load the same EventDZ app: auth, explore/search, event details, event creation, profiles, messages, notifications, dashboard, admin, policies and contact pages.

Native-only features such as push notifications, offline sync and QR scanning are listed in `docs/feature-map.md` as the next layer because they require platform services beyond the existing web app.

### Offline trip kit

Run `node scripts/build-trip-kit.mjs` from the repository root after installing dependencies and before building either mobile app. The script uses the public Supabase URL and anonymous key from the environment or .env.local. It generates the self-contained public/trip-kit/index.html used by both apps. Amplify runs this step during deployment.
