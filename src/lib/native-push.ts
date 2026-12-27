'use client'

// Talks to the EventDZ iPhone app around this page (see mobile/ios PushBridge.swift).
// In a normal browser none of this is available and the web push flow applies.

export interface NativePushState { status: 'granted' | 'denied' | 'notDetermined' | 'unavailable'; token?: string; environment?: 'production' | 'sandbox' }

type Bridge = { postMessage: (message: unknown) => void }
const EVENT = 'eventdz-native-push'
const TOKEN_KEY = 'eventdz-native-push-token'

function bridge(): Bridge | null {
  const handlers = (window as unknown as { webkit?: { messageHandlers?: Record<string, Bridge> } }).webkit?.messageHandlers
  return handlers?.eventdzPush ?? null
}

export const isNativeApp = () => typeof window !== 'undefined' && !!bridge()

function ask(action: 'status' | 'enable', timeout: number): Promise<NativePushState> {
  const native = bridge()
  if (!native) return Promise.resolve({ status: 'unavailable' })
  return new Promise(resolve => {
    let timer = 0
    const listener = (event: Event) => {
      window.clearTimeout(timer)
      window.removeEventListener(EVENT, listener)
      const detail = (event as CustomEvent<NativePushState>).detail
      if (detail?.token) try { localStorage.setItem(TOKEN_KEY, detail.token) } catch { /* private mode */ }
      resolve(detail ?? { status: 'unavailable' })
    }
    timer = window.setTimeout(() => { window.removeEventListener(EVENT, listener); resolve({ status: 'unavailable' }) }, timeout)
    window.addEventListener(EVENT, listener)
    native.postMessage({ action })
  })
}

/** Current permission and device token, without prompting. */
export const nativePushStatus = () => ask('status', 4000)
/** Shows the iOS permission prompt if needed, then returns the device token. */
export const enableNativePush = () => ask('enable', 30000)
/** The token this device last reported, to unregister it on sign out. */
export const lastNativeToken = () => { try { return localStorage.getItem(TOKEN_KEY) } catch { return null } }
