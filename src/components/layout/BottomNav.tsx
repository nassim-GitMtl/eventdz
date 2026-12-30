'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Search, Plus, MessageSquare, User, LayoutDashboard, CalendarDays, Wallet, type LucideIcon } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useLocale } from '@/hooks/useLocale'
import { useActivity } from '@/contexts/ActivityContext'
import { ORGANIZER_TABS, activeHref, bottomNavHidden } from '@/lib/organizer-nav'
import { cn } from '@/lib/utils'

const ORGANIZER_ICONS: Record<string, LucideIcon> = {
  '/dashboard': LayoutDashboard, '/dashboard/outings': CalendarDays, '/events/create': Plus, '/dashboard/payments': Wallet, '/messages': MessageSquare,
}

export function BottomNav() {
  const pathname = usePathname()
  const { isOrganizer } = useAuth()
  const { t } = useLocale()
  const { unreadMessages } = useActivity()
  if (bottomNavHidden(pathname)) return null
  const messagesBadge = unreadMessages != null && unreadMessages > 0 ? (unreadMessages > 99 ? '99+' : unreadMessages) : null
  const messagesLabel = messagesBadge ? `${t('messages')}, ${unreadMessages} non lus` : undefined
  const items = isOrganizer ? ORGANIZER_TABS.map(tab => ({ href: tab.href, icon: ORGANIZER_ICONS[tab.href], label: tab.label })) : [
    { href: '/', icon: Home, label: t('home') },
    { href: '/explore', icon: Search, label: t('explore') },
    { href: '/organizer-access', icon: Plus, label: 'Organiser' },
    { href: '/messages', icon: MessageSquare, label: t('messages') },
    { href: '/profile', icon: User, label: t('profile') },
  ]
  // Home is only active on itself; every other tab also covers its sub-pages.
  const current = pathname === '/' ? '/' : activeHref(pathname ?? '', items.map(item => item.href).filter(href => href !== '/'))
  return <nav aria-label="Navigation mobile" className="hide-with-keyboard fixed inset-x-0 bottom-0 z-40 border-t border-[var(--line)] bg-white/95 backdrop-blur safe-area-pb md:hidden">
    <div className="mx-auto grid max-w-lg grid-cols-5 px-2">
      {items.map(({ href, icon: Icon, label }) => {
        const active = current === href
        const isMessages = href === '/messages'
        return <Link key={href} href={href} aria-current={active ? 'page' : undefined} aria-label={isMessages ? messagesLabel : undefined} className={cn('flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold', active ? 'text-[var(--brand-dark)]' : 'text-[var(--ink-500)]')}><span className={cn('relative flex h-7 w-12 items-center justify-center rounded-full transition-colors', active && 'bg-[var(--brand-light)]')}><Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.75} />{isMessages && messagesBadge && <span aria-hidden="true" className="absolute -top-1 end-1 min-w-4 rounded-full bg-[var(--brand)] px-1 text-center text-[10px] font-bold leading-4 text-[var(--brand-ink)]">{messagesBadge}</span>}</span><span className="max-w-full truncate px-0.5">{label}</span></Link>
      })}
    </div>
  </nav>
}
