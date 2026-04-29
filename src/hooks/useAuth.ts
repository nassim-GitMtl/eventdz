'use client'

import { useEffect, useState, useCallback } from 'react'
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

export function useAuth(): AuthState & {
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
} {
  const [state, setState] = useState<AuthState>({
    user: null,
    profile: null,
    loading: true,
    isAdmin: false,
    isOrganizer: false,
    isVerifiedOrganizer: false,
  })

  const supabase = createSupabaseClient()

  const fetchProfile = useCallback(async (userId: string) => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', userId)
      .single()
    return data as Profile | null
  }, [supabase])

  const refreshProfile = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const profile = await fetchProfile(user.id)
      setState(prev => ({
        ...prev,
        profile,
        isAdmin: profile?.role === 'admin',
        isOrganizer: ['organizer', 'verified_organizer', 'admin'].includes(profile?.role ?? ''),
        isVerifiedOrganizer: profile?.role === 'verified_organizer',
      }))
    }
  }, [supabase, fetchProfile])

  useEffect(() => {
    const initAuth = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const profile = await fetchProfile(user.id)
        setState({
          user,
          profile,
          loading: false,
          isAdmin: profile?.role === 'admin',
          isOrganizer: ['organizer', 'verified_organizer', 'admin'].includes(profile?.role ?? ''),
          isVerifiedOrganizer: profile?.role === 'verified_organizer',
        })
      } else {
        setState(prev => ({ ...prev, loading: false }))
      }
    }

    initAuth()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_, session) => {
      if (session?.user) {
        const profile = await fetchProfile(session.user.id)
        setState({
          user: session.user,
          profile,
          loading: false,
          isAdmin: profile?.role === 'admin',
          isOrganizer: ['organizer', 'verified_organizer', 'admin'].includes(profile?.role ?? ''),
          isVerifiedOrganizer: profile?.role === 'verified_organizer',
        })
      } else {
        setState({ user: null, profile: null, loading: false, isAdmin: false, isOrganizer: false, isVerifiedOrganizer: false })
      }
    })

    return () => subscription.unsubscribe()
  }, [supabase, fetchProfile])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
  }, [supabase])

  return { ...state, signOut, refreshProfile }
}
