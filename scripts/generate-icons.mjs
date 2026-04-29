/**
 * Generates PWA icons using pure Node.js built-ins (no npm deps).
 * Creates valid PNG files with an orange background and white "E".
 */
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const publicDir = join(__dirname, '..', 'public')
const iconsDir = join(publicDir, 'icons')
mkdirSync(iconsDir, { recursive: true })

// CRC32 table
const crcTable = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = (c & 1) ? 0xEDB88320 ^ (c >>> 1) : c >>> 1
    t[n] = c
  }
  return t
})()

function crc32(buf) {
  let crc = 0xFFFFFFFF
  for (const b of buf) crc = crcTable[(crc ^ b) & 0xFF] ^ (crc >>> 8)
  return (crc ^ 0xFFFFFFFF) >>> 0
}

function chunk(type, data) {
  const typeBytes = Buffer.from(type, 'ascii')
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const crcBuf = Buffer.concat([typeBytes, data])
  const crcVal = Buffer.alloc(4)
  crcVal.writeUInt32BE(crc32(crcBuf))
  return Buffer.concat([len, typeBytes, data, crcVal])
}

function makePNG(size, r, g, b) {
  // PNG signature
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

  // IHDR
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)  // width
  ihdr.writeUInt32BE(size, 4)  // height
  ihdr[8] = 8   // bit depth
  ihdr[9] = 2   // color type: RGB
  ihdr[10] = 0  // compression
  ihdr[11] = 0  // filter
  ihdr[12] = 0  // interlace

  // Image data: each row = filter byte (0) + RGB pixels
  const rowSize = 1 + size * 3
  const rawData = Buffer.alloc(size * rowSize)
  for (let y = 0; y < size; y++) {
    const rowStart = y * rowSize
    rawData[rowStart] = 0 // filter type: None
    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 3

      // Rounded corner mask
      const cx = size / 2, cy = size / 2
      const radius = size * 0.18
      const dx = Math.abs(x - cx + 0.5) - (cx - radius)
      const dy = Math.abs(y - cy + 0.5) - (cy - radius)
      const inside = dx <= 0 || dy <= 0
        ? true
        : Math.sqrt(dx * dx + dy * dy) <= radius

      if (!inside) {
        // transparent-ish: write white (outside rounded rect — PNG is RGB, no alpha)
        rawData[px] = 255; rawData[px+1] = 255; rawData[px+2] = 255
        continue
      }

      // "E" letter glyph (very simple pixel font scaled to icon size)
      const lx = (x - size * 0.2) / (size * 0.6)  // 0..1 in letter box
      const ly = (y - size * 0.2) / (size * 0.6)  // 0..1 in letter box
      let isLetter = false

      if (lx >= 0 && lx <= 1 && ly >= 0 && ly <= 1) {
        const stroke = 0.15  // stroke width relative to letter box
        // Left vertical bar
        if (lx <= stroke) isLetter = true
        // Top bar
        if (ly <= stroke && lx <= 1) isLetter = true
        // Middle bar (45-65%)
        if (ly >= 0.42 && ly <= 0.58 && lx <= 0.85) isLetter = true
        // Bottom bar
        if (ly >= 1 - stroke && lx <= 1) isLetter = true
      }

      if (isLetter) {
        rawData[px] = 255; rawData[px+1] = 255; rawData[px+2] = 255
      } else {
        rawData[px] = r; rawData[px+1] = g; rawData[px+2] = b
      }
    }
  }

  const compressed = deflateSync(rawData, { level: 6 })
  const idat = chunk('IDAT', compressed)
  const iend = chunk('IEND', Buffer.alloc(0))

  return Buffer.concat([sig, chunk('IHDR', ihdr), idat, iend])
}

// Orange: #f97316 = rgb(249, 115, 22)
const [R, G, B] = [249, 115, 22]

const sizes = [72, 96, 128, 144, 152, 192, 384, 512]
for (const size of sizes) {
  const png = makePNG(size, R, G, B)
  const outPath = join(iconsDir, `icon-${size}x${size}.png`)
  writeFileSync(outPath, png)
  console.log(`✓ icons/icon-${size}x${size}.png (${png.length} bytes)`)
}

// icon.png (used in layout.tsx favicon)
writeFileSync(join(publicDir, 'icon.png'), makePNG(192, R, G, B))
console.log('✓ icon.png')

// apple-touch-icon.png
writeFileSync(join(publicDir, 'apple-touch-icon.png'), makePNG(180, R, G, B))
console.log('✓ apple-touch-icon.png')

// og-image.png (1200x630, simple orange rectangle — good enough for OG)
// Use a flat color image (no letter, just the brand color)
const ogW = 1200, ogH = 630
const ogRow = 1 + ogW * 3
const ogRaw = Buffer.alloc(ogH * ogRow)
for (let y = 0; y < ogH; y++) {
  ogRaw[y * ogRow] = 0
  for (let x = 0; x < ogW; x++) {
    const px = y * ogRow + 1 + x * 3
    ogRaw[px] = R; ogRaw[px+1] = G; ogRaw[px+2] = B
  }
}
const ogSig = Buffer.from([137,80,78,71,13,10,26,10])
const ogIhdr = Buffer.alloc(13)
ogIhdr.writeUInt32BE(ogW, 0); ogIhdr.writeUInt32BE(ogH, 4)
ogIhdr[8] = 8; ogIhdr[9] = 2
const ogPng = Buffer.concat([ogSig, chunk('IHDR', ogIhdr), chunk('IDAT', deflateSync(ogRaw, {level:6})), chunk('IEND', Buffer.alloc(0))])
writeFileSync(join(publicDir, 'og-image.png'), ogPng)
console.log('✓ og-image.png (1200x630)')

// screenshots/home.png placeholder
mkdirSync(join(publicDir, 'screenshots'), { recursive: true })
const ssW = 390, ssH = 844
const ssRow = 1 + ssW * 3
const ssRaw = Buffer.alloc(ssH * ssRow)
for (let y = 0; y < ssH; y++) {
  ssRaw[y * ssRow] = 0
  for (let x = 0; x < ssW; x++) {
    const px = y * ssRow + 1 + x * 3
    // Light gray background
    ssRaw[px] = 249; ssRaw[px+1] = 250; ssRaw[px+2] = 251
  }
}
const ssIhdr = Buffer.alloc(13)
ssIhdr.writeUInt32BE(ssW, 0); ssIhdr.writeUInt32BE(ssH, 4)
ssIhdr[8] = 8; ssIhdr[9] = 2
const ssPng = Buffer.concat([ogSig, chunk('IHDR', ssIhdr), chunk('IDAT', deflateSync(ssRaw, {level:6})), chunk('IEND', Buffer.alloc(0))])
writeFileSync(join(publicDir, 'screenshots', 'home.png'), ssPng)
console.log('✓ screenshots/home.png (390x844)')

console.log('\nAll assets generated!')
