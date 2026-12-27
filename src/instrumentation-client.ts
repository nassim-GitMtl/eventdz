import { reportClientError } from './lib/client-monitoring'

/** Which category a thrown value belongs to, or null when it is not the site's fault. */
function classify(reason: unknown, fallback: 'unhandled_error' | 'unhandled_rejection') {
  const error = reason as { name?: unknown; message?: unknown; stack?: unknown } | null
  const name = typeof error?.name === 'string' ? error.name : ''
  const message = typeof error?.message === 'string' ? error.message : ''
  const stack = typeof error?.stack === 'string' ? error.stack : ''
  // A request the browser cancelled because the visitor left the page.
  if (name === 'AbortError') return null
  // Scripts that browser extensions inject into the page.
  if (/(chrome|moz|safari(-web)?)-extension:\/\//.test(stack)) return null
  if (name === 'ChunkLoadError' || /Loading (CSS )?chunk|Failed to fetch dynamically imported module|Importing a module script failed/.test(message)) return 'chunk_error'
  return fallback
}

window.addEventListener('error', event => {
  // "Script error." from another origin carries no error object and nothing to act on.
  if (!event.error) return
  const code = classify(event.error, 'unhandled_error')
  if (code) reportClientError(code)
})
window.addEventListener('unhandledrejection', event => {
  const code = classify(event.reason, 'unhandled_rejection')
  if (code) reportClientError(code)
})
