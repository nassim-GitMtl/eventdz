import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { inflateSync } from 'node:zlib'

const root = new URL('../', import.meta.url)
const read = path => readFile(new URL(path, root), 'utf8')
const bytes = path => readFile(new URL(path, root))

// The ticket logo as delivered by the brand owner (checked against their PNG exports).
// Any edit to these files changes the hash: the logo is used as is, never redrawn.
const DELIVERED = {
  'billet-couleur': '3e9b1528927e0296366a4b81ce5c47a80b253d1f2a2d0c0363c3b0d23b033c99',
  'billet-fond-sombre': '55aed3233ec8b4c9f8a9fc4b61e6f4eeecaff7eb6b6cb1fc1c66e1f8ea3dc805',
  'billet-icone': 'a8e13da14a4fbcfc6fb566bdc94a8f5675332ed6b9bc43e1ceb779a4153a0fdd',
  'billet-noir': '3c3a15b49de382cbf6bffd1db36e349a2e94145387505048d290374d8a7092a5',
  'billet-petit-couleur': '97757df721dd9f9b7341731326f1dffcc08dd7500df1688ad38c77550f894e9d',
  'billet-petit-noir': '9917953149fe76176fbc535f5a4d2be10bb464ec5399d382c422f09515995b94',
}

/** Width, height and top-left pixel of an 8-bit RGB(A) PNG. Row 0's first pixel is raw under every filter. */
function png(buffer) {
  assert.equal(buffer.toString('ascii', 1, 4), 'PNG')
  const width = buffer.readUInt32BE(16), height = buffer.readUInt32BE(20)
  const idat = []
  for (let at = 8; at < buffer.length;) {
    const length = buffer.readUInt32BE(at), type = buffer.toString('ascii', at + 4, at + 8)
    if (type === 'IDAT') idat.push(buffer.subarray(at + 8, at + 8 + length))
    at += length + 12
  }
  const data = inflateSync(Buffer.concat(idat))
  const hex = [...data.subarray(1, 4)].map(value => value.toString(16).padStart(2, '0')).join('')
  return { width, height, corner: `#${hex}` }
}

test('the ticket logo files ship exactly as delivered', async () => {
  for (const [name, hash] of Object.entries(DELIVERED)) {
    const digest = createHash('sha256').update(await bytes(`public/brand/${name}.svg`)).digest('hex')
    assert.equal(digest, hash, name)
  }
})

test('the logo is the full ticket, at least 150 px wide, white on dark', async () => {
  const logo = await read('src/components/layout/Logo.tsx')
  assert.match(logo, /\/brand\/billet-couleur\.svg/)
  assert.match(logo, /\/brand\/billet-fond-sombre\.svg/)
  assert.match(logo, /tone === 'light' \? '\/brand\/billet-fond-sombre\.svg'/)
  assert.doesNotMatch(logo, /Compass|font-display/)
  assert.ok(Number(logo.match(/LOGO_WIDTH = (\d+)/)?.[1]) >= 150, 'the small versions exist for under 150 px')
})

test('every web icon is drawn from billet-icone, with maskable versions apart', async () => {
  const manifest = JSON.parse(await read('public/manifest.json'))
  assert.ok(manifest.icons.every(icon => icon.purpose === 'any' || icon.purpose === 'maskable'))
  assert.deepEqual(manifest.icons.filter(icon => icon.purpose === 'maskable').map(icon => icon.sizes).sort(), ['192x192', '512x512'])
  const files = [...manifest.icons.map(icon => [`public${icon.src}`, icon.sizes]), ['public/icon.png', '192x192'], ['public/apple-touch-icon.png', '180x180']]
  for (const [path, sizes] of files) {
    const { width, height, corner } = png(await bytes(path))
    assert.equal(`${width}x${height}`, sizes, path)
    assert.equal(corner, '#e8361e', path)
  }
  const og = png(await bytes('public/og-image.png'))
  assert.equal(`${og.width}x${og.height}`, '1200x630')
  assert.equal(og.corner, '#e8361e')
})

test('the browser tab icon is the ticket', async () => {
  const ico = await bytes('src/app/favicon.ico')
  assert.equal(ico.readUInt16LE(2), 1, 'an icon file')
  const count = ico.readUInt16LE(4)
  assert.ok(count >= 2)
  for (let entry = 0; entry < count; entry++) {
    const size = ico.readUInt32LE(6 + entry * 16 + 8), offset = ico.readUInt32LE(6 + entry * 16 + 12)
    assert.equal(png(ico.subarray(offset, offset + size)).corner, '#e8361e')
  }
})

test('the Android app icon is billet-icone, uniformly scaled into the safe zone', async () => {
  const res = 'mobile/android/app/src/main/res'
  assert.match(await read(`${res}/drawable/ic_eventdz_background.xml`), /android:fillColor="#E8361E"/)
  const foreground = await read(`${res}/drawable/ic_eventdz_foreground.xml`)
  assert.match(foreground, /android:pathData="M100 136H412A34 34 0 0 1 446 170V222/)
  assert.match(foreground, /android:scaleX="0\.140625"\s+android:scaleY="0\.140625"/)
  assert.match(foreground, /android:translateX="129\.17"\s+android:translateY="324"/)
  const colors = await read(`${res}/values/colors.xml`)
  assert.match(colors, /name="brand">#DE321B</)
  assert.match(colors, /name="forest">#000000</)
  assert.match(await read('mobile/android/app/src/main/java/com/eventdz/mobile/MainActivity.java'), /setBackgroundColor\(0xFF000000\)/)
})

test('the iPhone app has the ticket icon and a black status band', async () => {
  const set = 'mobile/ios/EventDZ/Resources/Assets.xcassets/AppIcon.appiconset'
  const contents = JSON.parse(await read(`${set}/Contents.json`))
  assert.equal(contents.images.length, 1)
  assert.equal(contents.images[0].size, '1024x1024')
  const icon = png(await bytes(`${set}/${contents.images[0].filename}`))
  assert.equal(`${icon.width}x${icon.height}`, '1024x1024')
  assert.equal(icon.corner, '#e8361e')
  const project = await read('mobile/ios/EventDZ.xcodeproj/project.pbxproj')
  assert.equal(project.match(/ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;/g)?.length, 2)
  assert.match(project, /Assets\.xcassets in Resources/)
  const root = await read('mobile/ios/EventDZ/App/RootView.swift')
  assert.match(root, /static let forest = Color\.black/)
})

test('no orange or green color codes left in the code', async () => {
  const { readdir } = await import('node:fs/promises')
  const old = /#ff6a2b|#ff7d45|#0f2f28|#1d4a40|#10201c|#c2410c|#e7efe9|#f3f3ef|rgba\(16, ?32, ?28|rgba\(194, ?65, ?12/i
  const offenders = []
  async function walk(dir) {
    for (const entry of await readdir(new URL(dir + '/', root), { withFileTypes: true })) {
      const path = `${dir}/${entry.name}`
      if (entry.isDirectory()) await walk(path)
      else if (/\.(tsx?|css|json|swift|java|xml)$/.test(entry.name) && old.test(await read(path))) offenders.push(path)
    }
  }
  for (const dir of ['src', 'mobile/ios/EventDZ', 'mobile/android/app/src/main']) await walk(dir)
  if (old.test(await read('public/manifest.json'))) offenders.push('public/manifest.json')
  assert.deepEqual(offenders, [])
})
