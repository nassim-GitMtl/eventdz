'use client'

import { useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { createSupabaseClient } from '@/lib/supabase'
import { isNativeApp, nativePushStatus } from '@/lib/native-push'

/**
 * In the iPhone app, once a member who already allowed notifications signs
 * in, keep this device registered for them (new install, new token, other account).
 */
export function NativePushSync() {
  const { user } = useAuth()
  const userId = user?.id
  useEffect(() => {
    if (!userId || !isNativeApp()) return
    let active = true
    void nativePushStatus().then(async state => {
      if (!active || state.status !== 'granted' || !state.token) return
      await createSupabaseClient().rpc('register_native_push_token', { device_token: state.token, apns_environment: state.environment ?? 'production' })
    })
    return () => { active = false }
  }, [userId])
  return null
}
