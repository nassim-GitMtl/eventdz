import { reportClientError } from './lib/client-monitoring'

window.addEventListener('error',event=>{
  const name = event.error?.name
  reportClientError(name === 'ChunkLoadError' ? 'chunk_error' : 'unhandled_error')
})
window.addEventListener('unhandledrejection',()=>reportClientError('unhandled_rejection'))
