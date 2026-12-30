'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Bell, Check, CheckCheck, Trash2, CalendarDays, MessageSquare, CreditCard, ShieldCheck, Users, ArrowUpRight, RefreshCw, AlertTriangle, CalendarClock, BellRing, MapPin, Star, XCircle } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useLocale } from '@/hooks/useLocale'
import { useActivity } from '@/contexts/ActivityContext'
import { createSupabaseClient } from '@/lib/supabase'
import { errorMessage } from '@/lib/error-message'
import { notificationLink } from '@/lib/notification-link'
import { formatRelativeTime, cn } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import toast from 'react-hot-toast'
import type { Notification } from '@/types'

function notificationIcon(type: string) {
  if (type === 'urgent_announcement') return AlertTriangle
  if (type === 'event_updated') return CalendarClock
  if (type === 'followed_organizer_published') return BellRing
  if (type === 'wilaya_new_event') return MapPin
  if (type === 'review_request' || type === 'new_review') return Star
  if (type === 'event_rejected' || type === 'event_cancelled') return XCircle
  if (type.includes('message') || type.includes('announcement')) return MessageSquare
  if (type.includes('payment')) return CreditCard
  if (type.includes('participant') || type.includes('join') || type.includes('registration')) return Users
  if (type.includes('warning')) return ShieldCheck
  return CalendarDays
}

export default function NotificationsPage() {
  const { user } = useAuth()
  const userId = user?.id
  const { locale } = useLocale()
  const { unread, revision, refresh } = useActivity()
  const [rows, setRows] = useState<Notification[]>([])
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const [limit, setLimit] = useState(25)
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const supabase = createSupabaseClient()

  useEffect(() => {
    if (!userId) { setRows([]); return }
    let active = true
    setLoading(true)
    setError('')
    void (async () => {
      try {
        let query = supabase.from('notifications').select('*', { count: 'exact' }).eq('user_id', userId)
        if (filter === 'unread') query = query.eq('is_read', false)
        const { data, error, count } = await query.order('created_at', { ascending: false }).order('id', { ascending: false }).limit(limit)
        if (error) throw error
        if (active) { setRows((data ?? []) as Notification[]); setCount(count ?? 0) }
      } catch (error) { if (active) setError(errorMessage(error, 'Impossible de charger les notifications.')) }
      finally { if (active) setLoading(false) }
    })()
    return () => { active = false }
  }, [userId, filter, limit, revision, supabase])

  async function mutate(action: 'read' | 'delete' | 'all', id?: string) {
    if (!userId || busyRef.current) return
    busyRef.current = true
    setBusy(true)
    try {
      if (action === 'all') {
        const { error } = await supabase.from('notifications').update({ is_read: true }).eq('user_id', userId).eq('is_read', false)
        if (error) throw error
      } else if (id) {
        const query = action === 'delete' ? supabase.from('notifications').delete() : supabase.from('notifications').update({ is_read: true })
        const { error } = await query.eq('id', id).eq('user_id', userId).select('id').single()
        if (error) throw error
      }
      refresh()
    } catch (error) { toast.error(errorMessage(error, 'Modification impossible. Réessayez.')) }
    finally { busyRef.current = false; setBusy(false) }
  }

  if (!userId) return null
  return <div className="app-page pt-2">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 px-1"><div><p className="section-eyebrow mb-2">Votre activité</p><h1 className="section-title-lg">Notifications</h1><p className="mt-3 text-sm text-[var(--ink-700)]">Demandes, confirmations et nouvelles de vos sorties.</p></div><Button variant="outline" disabled={busy || !unread} onClick={() => mutate('all')}><CheckCheck className="h-4 w-4" />Tout marquer comme lu</Button></div>
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
      <Link href="/notifications/settings" className="text-sm font-semibold text-[var(--brand-dark)] lg:col-span-2">Gérer mes préférences de notifications</Link>
      <section className="overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white" aria-label="Boîte de notifications">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-3 sm:px-6"><div className="flex gap-2" aria-label="Filtrer les notifications">{[{ value: 'all' as const, label: 'Toutes' }, { value: 'unread' as const, label: 'Non lues' }].map(item => <button key={item.value} aria-pressed={filter === item.value} onClick={() => { setFilter(item.value); setLimit(25) }} className={cn('inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors', filter === item.value ? 'bg-[var(--forest)] text-[var(--forest-ink)]' : 'text-[var(--ink-800)] hover:bg-[var(--bg-muted)]')}>{item.label}{item.value === 'unread' && unread != null && <span className="rounded-full bg-[var(--bg-muted)] px-2 py-0.5 text-xs tabular-nums text-[var(--ink-800)]">{unread}</span>}</button>)}</div><button aria-label="Actualiser les notifications" disabled={loading} onClick={refresh} className="icon-btn h-10 w-10"><RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} /></button></div>
        {error ? <div role="alert" className="p-6 text-sm"><p>{error}</p><Button variant="outline" className="mt-4" onClick={refresh}>Réessayer</Button></div> : loading && !rows.length ? <div role="status" className="p-8 text-sm text-[var(--ink-700)]">Chargement des notifications…</div> : !rows.length ? <div role="status" className="flex flex-col items-center px-6 py-16 text-center"><Bell className="mb-5 h-9 w-9 text-[var(--brand-dark)]" strokeWidth={1.25} /><h2 className="font-display text-2xl">{filter === 'unread' ? 'Vous êtes à jour' : 'Rien de nouveau pour le moment'}</h2><p className="mt-3 max-w-sm text-sm leading-relaxed text-[var(--ink-700)]">{filter === 'unread' ? 'Aucune notification non lue.' : 'Vos demandes de participation et les nouvelles de vos sorties apparaîtront ici.'}</p><Link href="/explore" className="mt-6 text-sm font-semibold text-[var(--brand-dark)] underline">Explorer les sorties</Link></div> : <ul aria-busy={loading} className="divide-y divide-[var(--line)]">{rows.map(notification => {
          const Icon = notificationIcon(notification.type)
          const href = notificationLink(notification.data)
          return <li key={notification.id} className={cn('flex gap-3 px-4 py-5 sm:gap-4 sm:px-6', !notification.is_read && 'bg-[var(--brand-light)]/50')}><div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', notification.type === 'urgent_announcement' ? 'bg-[var(--danger-soft)]' : 'bg-[var(--bg-muted)]')}><Icon className={cn('h-4 w-4', notification.type === 'urgent_announcement' ? 'text-[var(--danger)]' : 'text-[var(--ink-700)]')} /></div><div className="min-w-0 flex-1"><div className="flex items-start gap-2"><h2 className="text-sm font-semibold leading-relaxed">{notification.title}</h2>{!notification.is_read && <span aria-label="Non lue" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brand-dark)]" />}</div><p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--ink-700)]">{notification.body}</p><time dateTime={notification.created_at} className="mt-2 block text-xs text-[var(--ink-700)]">{formatRelativeTime(notification.created_at, locale)}</time>{href && <Link href={href} onClick={() => { if (!notification.is_read) void mutate('read', notification.id) }} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-dark)]">Voir les détails<ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" /></Link>}</div><div className="flex shrink-0 flex-col gap-1 sm:flex-row">{!notification.is_read && <button aria-label={`Marquer comme lue : ${notification.title}`} disabled={busy} onClick={() => mutate('read', notification.id)} className="icon-btn h-10 w-10 text-[var(--ink-700)] disabled:opacity-40"><Check className="h-4 w-4" /></button>}<button aria-label={`Supprimer : ${notification.title}`} disabled={busy} onClick={() => mutate('delete', notification.id)} className="icon-btn h-10 w-10 text-[var(--ink-700)] hover:text-[var(--danger)] disabled:opacity-40"><Trash2 className="h-4 w-4" /></button></div></li>
        })}</ul>}
        {!error && rows.length < count && <div className="border-t border-[var(--line)] p-4 text-center"><Button variant="ghost" loading={loading} onClick={() => setLimit(value => value + 25)}>Voir plus de notifications</Button></div>}
      </section>
      <aside className="hidden lg:block"><div className="rounded-[var(--radius-2xl)] bg-[var(--forest)] p-6 text-[var(--forest-ink)]"><ShieldCheck className="mb-4 h-6 w-6 text-[var(--brand)]" strokeWidth={1.5} /><h2 className="font-display text-xl text-white">Gardez le fil</h2><p className="mt-3 text-sm leading-relaxed text-[var(--forest-ink)]/75">Les notifications vous informent des changements liés à vos sorties. Pour discuter avec votre groupe, retrouvez vos conversations.</p><Link href="/messages" className="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)]"><MessageSquare className="h-4 w-4" />Ouvrir les messages</Link></div></aside>
    </div>
  </div>
}
