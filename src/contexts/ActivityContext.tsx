'use client'

import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { createSupabaseClient } from '@/lib/supabase'

const ActivityContext = createContext({ unread: null as number | null, unreadMessages: null as number | null, revision: 0, refresh: () => {} })

export function ActivityProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id
  // unread: every unread alert (the bell); unreadMessages: the new-message ones (the Messages tab).
  const [counts, setCounts] = useState<{ unread: number | null; unreadMessages: number | null }>({ unread: null, unreadMessages: null })
  const [revision, setRevision] = useState(0)
  const refresh = useCallback(() => setRevision(value => value + 1), [])

  useEffect(() => {
    setCounts({ unread: null, unreadMessages: null })
    if (!userId) return
    let active = true
    const supabase = createSupabaseClient()
    const unreadAlerts = () => supabase.from('notifications').select('id', { count: 'exact', head: true })
      .eq('user_id', userId).eq('is_read', false)
    void Promise.all([unreadAlerts(), unreadAlerts().eq('type', 'new_message')]).then(([all, messages]) => {
      if (!active) return
      setCounts(current => ({
        unread: all.error ? current.unread : all.count ?? 0,
        unreadMessages: messages.error ? current.unreadMessages : messages.count ?? 0,
      }))
    })
    return () => { active = false }
  }, [userId, revision])

  useEffect(() => {
    if (!userId) return
    let active = true
    let debounce: ReturnType<typeof setTimeout>
    const schedule = () => { clearTimeout(debounce); debounce = setTimeout(() => { if (active) refresh() }, 150) }
    const supabase = createSupabaseClient()
    const channel = supabase.channel(`activity:${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, schedule)
      .subscribe(status => { if (status === 'SUBSCRIBED') schedule() })
    const onVisible = () => { if (document.visibilityState === 'visible') schedule() }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    // Refresh also reconciles deletes, which cannot be reliably row-filtered by Realtime.
    const timer = setInterval(onVisible, 60000)
    return () => {
      active = false
      clearTimeout(debounce)
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
      void supabase.removeChannel(channel)
    }
  }, [userId, refresh])

  return <ActivityContext.Provider value={{ unread: counts.unread, unreadMessages: counts.unreadMessages, revision, refresh }}>{children}</ActivityContext.Provider>
}

export const useActivity = () => useContext(ActivityContext)
