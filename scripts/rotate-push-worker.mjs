// Rotate only the app-generated worker token; never retrieve any stored secret.
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'

const project = JSON.parse(readFileSync('.vercel/project.json', 'utf8'))
if (!process.argv.includes('--owner-approved') || project.projectId !== 'prj_454A5BkFZlCjk68yKlsVxBl9NeTV') throw new Error('Owner approval and the correct production project are required.')
let stage = 'transport lockdown'
function run(args, input) {
  const result = spawnSync('npx', ['--offline', ...args], { input, encoding: 'utf8', timeout: stage === 'deployment' ? 600000 : 120000, maxBuffer: 4 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'] })
  if (result.status !== 0) throw new Error('Operation failed')
}
async function main() {
  const remote = '--remote=brjqjqlhmhqbgzemfewx'
  run(['supabase', 'db', 'query', remote, '--file', 'supabase/jobs/harden-push-transport.sql', '--yes'])
  console.log('Paused push delivery, checked public roles, and cleared pending transport requests.')
  const secret = randomBytes(48).toString('base64url')
  stage = 'worker-token storage'
  run(['vercel', 'env', 'add', 'CRON_SECRET', '--environment', 'production', '--sensitive', '--force', '--yes'], secret)
  const sql = `DO $rotate$ DECLARE target uuid; BEGIN
    SELECT id INTO STRICT target FROM vault.secrets WHERE name='eventdz_worker_secret';
    PERFORM vault.update_secret(target, '${secret}');
  END $rotate$;`
  run(['supabase', 'db', 'query', remote, '--file', '/dev/stdin', '--yes'], sql)
  console.log('Rotated the worker token in encrypted production storage and Vault.')
  stage = 'deployment'
  run(['vercel', 'deploy', '--prod', '--yes'])
  stage = 'authentication verification'
  let verified = false
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const response = await fetch('https://eventdz-khaki.vercel.app/api/jobs/notifications', { method: 'POST', headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(60000) })
      verified = response.ok
    } catch { /* A cold deployment may not be reachable immediately after aliasing. */ }
    if (verified) break
    await new Promise(resolve => setTimeout(resolve, 10000))
  }
  if (!verified) throw new Error('Operation failed')
  stage = 'scheduler activation'
  run(['supabase', 'db', 'query', remote, '--file', 'supabase/jobs/push-delivery.sql', '--yes'])
  console.log('Verified the rotated token and resumed protected once-per-minute delivery.')
}
main().catch(() => { console.error(`Worker setup stopped during ${stage}; confidential output was suppressed. Inspect the scheduler state before retrying.`); process.exitCode = 1 })
