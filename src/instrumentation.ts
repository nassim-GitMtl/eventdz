import type { Instrumentation } from 'next'

export const onRequestError: Instrumentation.onRequestError = async (_error, request) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { monitoringPage } = await import('./lib/release-features')
  const page = monitoringPage(request.path)
  console.error(JSON.stringify({ application:'EventDZ',error_code:'server_error',page }))
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return
  try {
    const { createAdminSupabaseClient } = await import('./lib/supabase-server')
    await createAdminSupabaseClient().rpc('record_runtime_error',{code:'server_error',page_path:page})
  } catch { /* Monitoring must never break the failing request. */ }
}
