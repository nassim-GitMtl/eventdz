# EventDZ Mobile

This folder adds iOS and Android apps for EventDZ. The first version is a native WebView shell, which is the fastest safe way to make all existing EventDZ functions available on both platforms without duplicating the Next.js product.

## Structure

- `ios/EventDZ.xcodeproj`: SwiftUI iOS app with `WKWebView`.
- `android`: Android app with a native `WebView` Activity.
- `docs/feature-map.md`: Web routes and native capabilities included in this mobile layer.

## Configure the web URL

Both apps default to `https://eventdz.amplify.app`.

- iOS: edit `EventDZWebURL` in `ios/EventDZ/Resources/Info.plist`.
- Android: edit `EVENTDZ_WEB_URL` in `android/app/build.gradle`.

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

Command-line build after Gradle is available:

```sh
cd mobile/android
gradle :app:assembleDebug
```

This machine currently does not have the Android SDK/Gradle CLI installed, so Android emulator QA needs Android Studio or command-line Android tooling installed first.

## What "all functions possible" means here

The app exposes all functions already implemented in the website because the native shells load the same EventDZ app: auth, explore/search, event details, event creation, profiles, messages, notifications, dashboard, admin, policies and contact pages.

Native-only features such as push notifications, offline sync and QR scanning are listed in `docs/feature-map.md` as the next layer because they require platform services beyond the existing web app.
