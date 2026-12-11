'use server'

import { createServerSupabaseClient } from './supabase-server'
import { redirect } from 'next/navigation'
import type { Profile } from '@/types'

export async function getSession() {
  const supabase = await createServerSupabaseClient()
  const { data: { session } } = await supabase.auth.getSession()
  return session
}

export async function getUser() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

export async function getProfile(): Promise<Profile | null> {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', user.id)
    .single()

  return data as Profile | null
}

export async function requireAuth() {
  const user = await getUser()
  if (!user) redirect('/login')
  return user
}

export async function requireAdmin() {
  const profile = await getProfile()
  if (!profile || profile.is_banned || profile.role !== 'admin') redirect('/')
  return profile
}

export async function requireOrganizer() {
  const profile = await getProfile()
  if (!profile || profile.is_banned || !['organizer', 'verified_organizer', 'admin'].includes(profile.role)) {
    redirect('/')
  }
  return profile
}
