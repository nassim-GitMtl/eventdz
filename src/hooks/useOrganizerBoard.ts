'use client'

import { useEffect, useState, useCallback } from 'react'
import toast from 'react-hot-toast'
import { createSupabaseClient } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { getOrganizerRegistrations } from '@/services/organizer-payments'
import type { Event, OrganizerRegistration } from '@/types'

/** The organizer's outings and every registration on them, for the dashboard pages. */
export function useOrganizerBoard(): { events: Event[]; registrations: OrganizerRegistration[]; loading: boolean; reload: () => void } {
  const { user, isOrganizer, loading: authLoading } = useAuth()
  const userId = user?.id
  const [events, setEvents] = useState<Event[]>([])
  const [registrations, setRegistrations] = useState<OrganizerRegistration[]>([])
  const [loading, setLoading] = useState(true)
  // Bumping the version re-runs the load; each run ignores results from earlier runs.
  const [version, setVersion] = useState(0)
  const reload = useCallback(() => setVersion(value => value + 1), [])

  useEffect(() => {
    if (authLoading) return
    if (!userId || !isOrganizer) return
    let active = true
    const load = async () => {
      setLoading(true)
      try {
        const supabase = createSupabaseClient()
        const [eventRows, registrationRows] = await Promise.all([
          supabase.from('events')
            .select('*, category:event_categories(*), wilaya:wilayas(*), images:event_images(*)')
            .eq('organizer_id', userId)
            .order('created_at', { ascending: false })
            .then(({ data, error }) => { if (error) throw error; return (data as unknown as Event[]) ?? [] }),
          getOrganizerRegistrations(),
        ])
        if (!active) return
        setEvents(eventRows)
        setRegistrations(registrationRows)
      } catch {
        if (active) toast.error('Impossible de charger vos sorties. Réessayez en actualisant la page.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [userId, isOrganizer, authLoading, version])

  // Signed out or not an organizer: nothing to load, so never stuck on the skeleton.
  return { events, registrations, loading: authLoading || (!!userId && isOrganizer && loading), reload }
}
