// Moves the notification worker to an AWS Amplify environment.
// Run only after the owner explicitly approves: it reads the Supabase service key,
// stores server secrets in Amplify, redeploys, and points the Supabase job at Amplify.
//   node scripts/configure-amplify.mjs --env preview --owner-approved
// Secret values stay in memory and reach the CLIs through stdin, never argv or files.
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { generateVAPIDKeys } from 'web-push'

const projectRef = 'brjqjqlhmhqbgzemfewx'
const region = 'eu-north-1'
const envIndex = process.argv.indexOf('--env')
const env = envIndex > 0 ? process.argv[envIndex + 1] : ''
if (!process.argv.includes('--owner-approved') || !/^[a-z][a-z0-9-]*$/.test(env ?? '')) {
  throw new Error('Usage: node scripts/configure-amplify.mjs --env <preview|production> --owner-approved')
}

function run(command, args, input, step, timeout = 120000) {
  const result = spawnSync(command, args, { input, encoding: 'utf8', timeout, maxBuffer: 4 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'] })
  // CLI output can contain credentials. Deliberately do not include it in errors or logs.
  if (result.status !== 0) throw new Error(`${step} failed; output was suppressed.`)
  return result.stdout
}
const amplify = (args, input, step, timeout) => run('aws', ['amplifygen3', ...args, '--region', region], input ?? '', step, timeout)
const sql = (query, step) => run('npx', ['--offline', 'supabase', 'db', 'query', `--remote=${projectRef}`, '--file', '/dev/stdin', '--yes'], query, step)

async function main() {
  const url = JSON.parse(amplify(['env', 'get', '--env', env, '--output', 'json'], '', 'reading the environment')).Url
  if (!/^https:\/\/[\w.-]+$/.test(url ?? '')) throw new Error('The environment has no URL yet: deploy it once first.')

  const keys = JSON.parse(run('npx', ['--offline', 'supabase', 'projects', 'api-keys', `--remote=${projectRef}`, '--reveal', '--output', 'json'], undefined, 'authorized credential retrieval'))
  const service = Array.isArray(keys) && keys.find(key => {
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

  // Browser push subscriptions belong to one origin, so the old site's keys are of no use here.
  const vapid = generateVAPIDKeys()
  const cronSecret = randomBytes(48).toString('base64url')
  const secrets = { SUPABASE_SERVICE_ROLE_KEY: service, VAPID_PRIVATE_KEY: vapid.privateKey, CRON_SECRET: cronSecret }
  for (const [name, value] of Object.entries(secrets)) {
    amplify(['var', 'set', name, '--secret', '-e', env], value, `storing ${name}`)
    console.log(`Stored ${name} as a secret in ${env}.`)
  }
  amplify(['var', 'set', 'VAPID_PUBLIC_KEY', vapid.publicKey, '-e', env], '', 'storing VAPID_PUBLIC_KEY')
  amplify(['var', 'set', 'VAPID_SUBJECT', `${url}/contact`, '-e', env], '', 'storing VAPID_SUBJECT')
  amplify(['var', 'set', 'NEXT_PUBLIC_APP_URL', url, '-e', env], '', 'storing NEXT_PUBLIC_APP_URL')

  console.log(`Deploying ${env} with the new server configuration.`)
  amplify(['deploy', '-e', env], '', 'deployment', 900000)
  const config = await fetch(`${url}/api/push/config`, { cache: 'no-store', signal: AbortSignal.timeout(20000) })
  if (!config.ok || (await config.json()).publicKey !== vapid.publicKey) throw new Error('Public configuration check failed; the Supabase job was not changed.')
  const unauthorized = await fetch(`${url}/api/jobs/notifications`, { method: 'POST', signal: AbortSignal.timeout(20000) })
  if (unauthorized.status !== 401) throw new Error('Worker authentication check failed; the Supabase job was not changed.')
  const worker = await fetch(`${url}/api/jobs/notifications`, { method: 'POST', headers: { Authorization: `Bearer ${cronSecret}` }, signal: AbortSignal.timeout(60000) })
  if (!worker.ok) throw new Error('Authenticated worker check failed; the Supabase job was not changed.')
  const result = await worker.json()
  console.log(`Worker verified: claimed ${Number(result.claimed)}, completed ${Number(result.completed)} jobs.`)

  // Replace the worker secret and retarget the every-minute job in one transaction.
  sql(`BEGIN;
    DO $vault$ DECLARE existing uuid; BEGIN
      SELECT id INTO existing FROM vault.secrets WHERE name = 'eventdz_worker_secret';
      IF existing IS NULL THEN
        PERFORM vault.create_secret('${cronSecret}', 'eventdz_worker_secret', 'EventDZ notification worker authentication');
      ELSE
        PERFORM vault.update_secret(existing, '${cronSecret}');
      END IF;
    END $vault$;
    CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
    CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
    SELECT cron.schedule('eventdz-push-delivery', '* * * * *', $job$
      SELECT net.http_post(
        url := '${url}/api/jobs/notifications',
        headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' ||
          (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'eventdz_worker_secret')),
        body := '{}'::jsonb,
        timeout_milliseconds := 55000
      );
    $job$);
    SELECT cron.alter_job(jobid, active := true) FROM cron.job WHERE jobname = 'eventdz-push-delivery';
    COMMIT;`, 'retargeting the Supabase job')
  console.log(`The every-minute notification job now calls ${url}.`)
  console.log('Browsers subscribed on the old site must turn notifications on again on this one.')
}

main().catch(error => {
  console.error(error instanceof Error && !/secret|key/i.test(error.message) ? error.message : 'Configuration failed; confidential output was suppressed.')
  process.exitCode = 1
})
