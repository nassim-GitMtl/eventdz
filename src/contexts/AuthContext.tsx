'use client'

import { cleanPacks } from '@/lib/trip-pack'
import { isNativeApp, lastNativeToken } from '@/lib/native-push'
import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react'
import { createSupabaseClient } from '@/lib/supabase'
import type { User } from '@supabase/supabase-js'
import type { Profile } from '@/types'

interface AuthState {
  user: User | null
  profile: Profile | null
  loading: boolean
  isAdmin: boolean
  isOrganizer: boolean
  isVerifiedOrganizer: boolean
}

interface AuthContextValue extends AuthState {
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    profile: null,
    loading: true,
    isAdmin: false,
    isOrganizer: false,
    isVerifiedOrganizer: false,
  })

  const supabase = createSupabaseClient()

  const buildState = (user: User | null, profile: Profile | null): AuthState => ({
    user,
    profile,
    loading: false,
    isAdmin: profile?.role === 'admin',
    isOrganizer: ['organizer', 'verified_organizer', 'admin'].includes(profile?.role ?? ''),
    isVerifiedOrganizer: profile?.role === 'verified_organizer',
  })

  const fetchProfile = useCallback(async (userId: string): Promise<Profile | null> => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', userId)
      .single()
    return data as Profile | null
  }, [supabase])

  const refreshProfile = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const profile = await fetchProfile(user.id)
    setState(buildState(user, profile))
  }, [supabase, fetchProfile])

  const signOut = useCallback(async () => {
    try {
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration('/')
        const subscription = await registration?.pushManager.getSubscription()
        if (subscription) {
          await supabase.from('push_subscriptions').delete().eq('endpoint',subscription.endpoint)
          await subscription.unsubscribe()
        }
      }
      // In the iPhone app, this device stops receiving the account's alerts.
      const nativeToken = isNativeApp() ? lastNativeToken() : null
      if (nativeToken) await supabase.rpc('unregister_native_push_token', { device_token: nativeToken })
    } catch { /* Signing out remains available even when the browser push service fails. */ }
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  }, [supabase])

  useEffect(() => {
    let active = true
    let version = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const load = async (user: User | null) => {
      const request = ++version
      try {
        const profile = user ? await fetchProfile(user.id) : null
        if (active && request === version) setState(buildState(user, profile))
      } catch {
        if (active && request === version) setState(buildState(null, null))
      }
    }
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (active && version === 0) void load(user)
    }).catch(() => { if (active && version === 0) void load(null) })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((action, session) => {
      if (action === 'SIGNED_OUT') cleanPacks()
      else if (session?.user) cleanPacks(session.user.id)
      // Supabase holds the auth lock while dispatching this callback.
      // Defer database requests until the callback has returned.
      version++
      clearTimeout(timer)
      timer = setTimeout(() => { if (active) void load(session?.user ?? null) }, 0)
    })

    return () => { active = false; clearTimeout(timer); subscription.unsubscribe() }
  }, [supabase, fetchProfile])

  return (
    <AuthContext.Provider value={{ ...state, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
