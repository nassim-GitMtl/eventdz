import { monitoringPage } from './release-features'

const lastSent = new Map<string, number>()
export function reportClientError(code: 'render_error' | 'chunk_error' | 'unhandled_error' | 'unhandled_rejection') {
  if (typeof window === 'undefined') return
  const page = monitoringPage(window.location.pathname)
  const key = `${code}:${page}`
  if (Date.now() - (lastSent.get(key) ?? 0) < 60000) return
  lastSent.set(key,Date.now())
  void fetch('/api/monitoring',{ method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,page}),keepalive:true }).catch(()=>{})
}
