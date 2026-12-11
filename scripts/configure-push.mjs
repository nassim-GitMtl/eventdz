// Run only after the owner explicitly approves server-credential access.
// Secret values stay in memory and are passed to CLIs through stdin, never argv or files.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { generateVAPIDKeys } from 'web-push'

const projectRef = 'brjqjqlhmhqbgzemfewx'
const production = 'https://eventdz-khaki.vercel.app'
const project = JSON.parse(readFileSync('.vercel/project.json', 'utf8'))
if (!process.argv.includes('--owner-approved') || project.projectId !== 'prj_454A5BkFZlCjk68yKlsVxBl9NeTV') {
  throw new Error('Explicit owner approval and the correct linked production project are required.')
}

function run(args, input, step) {
  const result = spawnSync('npx', ['--offline', ...args], {
    input, encoding: 'utf8', timeout: step === 'deployment' ? 600000 : 120000,
    maxBuffer: 4 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'],
  })
  // CLI output can contain credentials. Deliberately do not include it in errors or logs.
  if (result.status !== 0) throw new Error(`${step} failed; credential output was suppressed.`)
  return result.stdout
}

async function main() {
  const names = ['SUPABASE_SERVICE_ROLE_KEY', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'CRON_SECRET']
  const existing = run(['vercel', 'env', 'ls', '--environment', 'production'], undefined, 'environment preflight')
  if (names.some(name => existing.includes(name))) throw new Error('Push configuration already exists. Refusing to rotate or overwrite secrets automatically.')

  const keys = JSON.parse(run(['supabase', 'projects', 'api-keys', `--remote=${projectRef}`, '--reveal', '--output', 'json'], undefined, 'authorized credential retrieval'))
  if (!Array.isArray(keys)) throw new Error('Unexpected credential response; no changes made.')
  const service = keys.find(key => {
    try {
      const payload = JSON.parse(Buffer.from(key.api_key.split('.')[1], 'base64url').toString())
      return payload.role === 'service_role' && payload.ref === projectRef
    } catch { return false }
  })?.api_key
  if (!service) throw new Error('No matching server credential found; no changes made.')

  const access = await fetch(`https://${projectRef}.supabase.co/rest/v1/push_jobs?select=id&limit=0`, {
    headers: { apikey: service, Authorization: `Bearer ${service}` }, signal: AbortSignal.timeout(15000),
  })
  if (!access.ok) throw new Error('Server credential verification failed; no changes made.')
  const devices = await fetch(`https://${projectRef}.supabase.co/rest/v1/push_subscriptions?select=id&limit=1`, {
    headers: { apikey: service, Authorization: `Bearer ${service}` }, signal: AbortSignal.timeout(15000),
  })
  if (!devices.ok || (await devices.json()).length !== 0) throw new Error('Existing device subscriptions require a migration review before generating keys.')

  const vapid = generateVAPIDKeys()
  const cronSecret = randomBytes(48).toString('base64url')
  const values = { SUPABASE_SERVICE_ROLE_KEY: service, VAPID_PUBLIC_KEY: vapid.publicKey, VAPID_PRIVATE_KEY: vapid.privateKey, CRON_SECRET: cronSecret }
  for (const [name, value] of Object.entries(values)) {
    run(['vercel', 'env', 'add', name, '--environment', 'production', '--sensitive', '--yes'], value, `storing ${name}`)
    console.log(`Stored ${name} as a production Secret.`)
  }

  const vaultSql = `DO $vault$ BEGIN
    IF EXISTS(SELECT 1 FROM vault.secrets WHERE name='eventdz_worker_secret') THEN
      RAISE EXCEPTION 'Worker secret already exists; refusing to replace it';
    END IF;
    PERFORM vault.create_secret('${cronSecret}', 'eventdz_worker_secret', 'EventDZ notification worker authentication');
  END $vault$;`
  run(['supabase', 'db', 'query', `--remote=${projectRef}`, '--file', '/dev/stdin', '--yes'], vaultSql, 'encrypted worker-secret storage')
  console.log('Stored the separate worker authentication secret in Supabase Vault.')

  console.log('Deploying production with the new server configuration.')
  run(['vercel', 'deploy', '--prod', '--yes'], undefined, 'deployment')
  const config = await fetch(`${production}/api/push/config`, { cache: 'no-store', signal: AbortSignal.timeout(20000) })
  if (!config.ok || (await config.json()).publicKey !== vapid.publicKey) throw new Error('Public configuration verification failed; delivery schedule not enabled.')
  const unauthorized = await fetch(`${production}/api/jobs/notifications`, { method: 'POST', signal: AbortSignal.timeout(20000) })
  if (unauthorized.status !== 401) throw new Error('Worker authentication verification failed; delivery schedule not enabled.')
  const worker = await fetch(`${production}/api/jobs/notifications`, {
    method: 'POST', headers: { Authorization: `Bearer ${cronSecret}` }, signal: AbortSignal.timeout(60000),
  })
  if (!worker.ok) throw new Error('Authenticated worker verification failed; delivery schedule not enabled.')
  const result = await worker.json()
  console.log(`Worker verified: claimed ${Number(result.claimed)}, completed ${Number(result.completed)} jobs.`)
  run(['supabase', 'db', 'query', `--remote=${projectRef}`, '--file', 'supabase/jobs/push-delivery.sql', '--yes'], undefined, 'delivery scheduler activation')
  console.log('Enabled the authenticated delivery job once per minute. No device subscriptions were created.')
}

main().catch(() => {
  console.error('Configuration failed; confidential output was suppressed. Check deployment and scheduler state before retrying.')
  process.exitCode = 1
})
