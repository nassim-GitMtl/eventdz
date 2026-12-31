import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

// What the App Store and Google Play check in the native apps, beyond App Review's content rules.
const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')

test('Play: a public page tells people how to delete their account and what is erased', async () => {
  const page = await read('src/app/(pages)/supprimer-mon-compte/page.tsx')
  assert.match(page, /Event DZ/)
  assert.match(page, /href="\/profile"/)
  assert.match(page, /Supprimer mon compte/)
  assert.match(page, /SUPPRIMER/)
  assert.match(page, /href="\/contact"/)
  assert.match(await read('src/app/sitemap.ts'), /\/supprimer-mon-compte/)
  assert.match(await read('src/app/(pages)/privacy/page.tsx'), /href="\/supprimer-mon-compte"/)
})

test('Play: the Android app targets API 36 and asks only for the camera', async () => {
  const gradle = await read('mobile/android/app/build.gradle')
  assert.ok(Number(gradle.match(/targetSdk (\d+)/)[1]) >= 36)
  const manifest = await read('mobile/android/app/src/main/AndroidManifest.xml')
  assert.doesNotMatch(manifest, /LOCATION/)
  assert.match(manifest, /android\.permission\.CAMERA/)
  assert.match(manifest, /android\.hardware\.camera" android:required="false"/)
})

test('Android 16: back gestures go through OnBackInvokedCallback', async () => {
  assert.match(await read('mobile/android/app/src/main/AndroidManifest.xml'), /android:enableOnBackInvokedCallback="true"/)
  assert.match(await read('mobile/android/app/src/main/java/com/eventdz/mobile/MainActivity.java'), /registerOnBackInvokedCallback/)
})

test('Android: the ticket scanner can open the camera inside the app', async () => {
  const activity = await read('mobile/android/app/src/main/java/com/eventdz/mobile/MainActivity.java')
  assert.match(activity, /onPermissionRequest\(PermissionRequest request\)/)
  assert.match(activity, /RESOURCE_VIDEO_CAPTURE/)
})

test('Android: the sign-in session is kept out of backups', async () => {
  const manifest = await read('mobile/android/app/src/main/AndroidManifest.xml')
  assert.match(manifest, /android:allowBackup="false"/)
  assert.match(manifest, /android:dataExtractionRules="@xml\/data_extraction_rules"/)
})

test('iOS: the app ships a privacy manifest with no tracking', async () => {
  const manifest = await read('mobile/ios/EventDZ/Resources/PrivacyInfo.xcprivacy')
  assert.match(manifest, /<key>NSPrivacyTracking<\/key>\s*<false\/>/)
  assert.match(await read('mobile/ios/EventDZ.xcodeproj/project.pbxproj'), /PrivacyInfo\.xcprivacy in Resources \*\/,/)
})

test('iOS: iPhone only, as listed in App Store Connect', async () => {
  const project = await read('mobile/ios/EventDZ.xcodeproj/project.pbxproj')
  assert.doesNotMatch(project, /TARGETED_DEVICE_FAMILY = "1,2"/)
  assert.match(project, /TARGETED_DEVICE_FAMILY = 1;/)
})

test('iOS: the ticket scanner camera is granted to EventDZ pages without a second prompt', async () => {
  assert.match(await read('mobile/ios/EventDZ/Web/EventDZWebView.swift'), /requestMediaCapturePermissionFor/)
})
