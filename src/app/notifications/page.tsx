'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, Check, Trash2 } from 'lucide-react'
import { createSupabaseClient } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { useLocale } from '@/hooks/useLocale'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { formatRelativeTime } from '@/lib/utils'
import type { Notification } from '@/types'

const TYPE_ICONS: Record<string, string> = {
  event_approved: '✅',
  join_request_approved: '🎉',
  join_request_rejected: '❌',
  payment_confirmed: '💳',
  event_reminder: '⏰',
  event_cancelled: '🚫',
  new_message: '💬',
  organizer_announcement: '📢',
  waitlist_available: '🎟',
  review_request: '⭐',
  admin_warning: '⚠️',
  new_participant: '👤',
}

export default function NotificationsPage() {
  const { user, loading: authLoading } = useAuth()
  const { locale } = useLocale()
  const router = useRouter()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const supabase = createSupabaseClient()

  useEffect(() => {
    if (authLoading) return
    if (!user) { router.push('/login'); return }
    fetchNotifications()
    subscribeToNotifications()
  }, [user])

  const fetchNotifications = async () => {
    if (!user) return
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50)
    setNotifications(data as Notification[] ?? [])
    setLoading(false)
  }

  const subscribeToNotifications = () => {
    if (!user) return
    const sub = supabase
      .channel('notifications')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${user.id}`,
      }, payload => {
        setNotifications(prev => [payload.new as Notification, ...prev])
      })
      .subscribe()
    return () => supabase.removeChannel(sub)
  }

  const markAllRead = async () => {
    if (!user) return
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false)
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
  }

  const markRead = async (id: string) => {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id)
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n))
  }

  const deleteNotification = async (id: string) => {
    await supabase.from('notifications').delete().eq('id', id)
    setNotifications(prev => prev.filter(n => n.id !== id))
  }

  const unreadCount = notifications.filter(n => !n.is_read).length

  if (!user) return null

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-gray-900">Notifications</h1>
          {unreadCount > 0 && (
            <span className="bg-orange-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
              {unreadCount}
            </span>
          )}
        </div>
        {unreadCount > 0 && (
          <Button variant="ghost" size="sm" onClick={markAllRead}>
            <Check className="w-4 h-4" />
            Tout lire
          </Button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="bg-white rounded-xl p-4 animate-pulse">
              <div className="flex gap-3">
                <div className="w-10 h-10 bg-gray-200 rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-3/4" />
                  <div className="h-3 bg-gray-200 rounded w-1/2" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon="🔔"
          title="Aucune notification"
          description="Vos notifications apparaîtront ici."
        />
      ) : (
        <div className="space-y-2">
          {notifications.map(notif => (
            <div
              key={notif.id}
              onClick={() => !notif.is_read && markRead(notif.id)}
              className={`bg-white rounded-xl border p-4 flex items-start gap-3 cursor-pointer hover:shadow-sm transition-all ${
                !notif.is_read ? 'border-orange-200 bg-orange-50' : 'border-gray-100'
              }`}
            >
              <span className="text-2xl flex-shrink-0 mt-0.5">
                {TYPE_ICONS[notif.type] ?? '🔔'}
              </span>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium text-gray-900 ${!notif.is_read ? 'font-semibold' : ''}`}>
                  {notif.title}
                </p>
                <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{notif.body}</p>
                <p className="text-xs text-gray-400 mt-1">
                  {formatRelativeTime(notif.created_at, locale)}
                </p>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                {!notif.is_read && (
                  <span className="w-2 h-2 bg-orange-500 rounded-full" />
                )}
                <button
                  onClick={e => { e.stopPropagation(); deleteNotification(notif.id) }}
                  className="p-1 text-gray-300 hover:text-red-400 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
