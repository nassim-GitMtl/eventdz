import { build } from 'esbuild'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'
if (!process.env.NEXT_PUBLIC_SUPABASE_URL) process.loadEnvFile('.env.local')
const define = { 'process.env.NODE_ENV':'"production"' }
for (const key of ['NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_ANON_KEY']) {
  if (!process.env[key]) throw new Error('Missing '+key)
  define['process.env.'+key] = JSON.stringify(process.env[key])
}
const bundle = await build({ entryPoints:['src/components/dashboard/OfflineTrips.tsx'], bundle:true, minify:true, write:false, jsx:'automatic', define, target:'safari16' })
const from = 'src/app/globals.css'
const css = await postcss([tailwind({optimize:true})]).process(await readFile(from,'utf8'),{from})
await mkdir('public/trip-kit',{recursive:true})
await writeFile('public/trip-kit/index.html',`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Event DZ · Hors ligne</title><style>${css.css}</style><body><div id="trip-root"></div><script>${bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')}</script></body></html>`)
