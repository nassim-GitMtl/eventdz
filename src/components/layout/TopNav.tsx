'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Bell, Plus, LayoutDashboard, LogOut, UserRound, ShieldCheck, ChevronDown, Compass } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { useLocale } from '@/hooks/useLocale'
import { useAuth } from '@/hooks/useAuth'
import { useActivity } from '@/contexts/ActivityContext'
import { Avatar } from '@/components/ui/Avatar'
import { Logo } from '@/components/layout/Logo'
import { isShellRoute } from '@/lib/organizer-nav'

export function TopNav() {
  const { t } = useLocale()
  const { user, profile, isAdmin, isOrganizer, signOut } = useAuth()
  const { unread, unreadMessages } = useActivity()
  const messagesBadge = unreadMessages != null && unreadMessages > 0 ? (unreadMessages > 99 ? '99+' : unreadMessages) : null
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [atTop, setAtTop] = useState(true)
  const menuRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => { if (!menuRef.current?.contains(event.target as Node)) setOpen(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); triggerRef.current?.focus() } }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
  }, [open])
  // On the home page the bar sits clear over the full-bleed photo until the page scrolls.
  useEffect(() => {
    if (pathname !== '/') return
    const update = () => setAtTop(window.scrollY < 24)
    const frame = requestAnimationFrame(update)
    window.addEventListener('scroll', update, { passive: true })
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', update) }
  }, [pathname])
  if (['/login', '/register', '/reset-password', '/auth/update-password', '/setup-profile'].some(path => pathname?.startsWith(path))) return null
  const close = () => setOpen(false)
  const clear = pathname === '/' && atTop && !open
  // Dashboard and admin carry their own sidebar from lg up.
  const shell = isShellRoute(pathname)
  const links = [{ href: '/', label: t('home') }, { href: '/explore', label: t('explore') }, ...(user ? [{ href: '/messages', label: t('messages') }] : [])]
  return (
    <header className={cn('fixed inset-x-0 top-0 z-40 border-b transition-colors duration-200', shell && 'lg:hidden', clear ? 'border-transparent bg-transparent' : 'border-[var(--line)] bg-white/95 backdrop-blur')}>
      <div className="page-shell flex h-20 items-center justify-between gap-4">
        <Link href="/" aria-label="EventDZ, accueil" className="flex shrink-0 items-center">
          <Logo tone={clear ? 'light' : 'dark'} />
        </Link>
        <nav aria-label="Navigation principale" className="hidden items-center gap-1 md:flex">
          {links.map(link => {
            const active = pathname === link.href || (link.href !== '/' && pathname?.startsWith(link.href))
            const isMessages = link.href === '/messages'
            return <Link key={link.href} href={link.href} aria-current={active ? 'page' : undefined} aria-label={isMessages && messagesBadge ? `${link.label}, ${unreadMessages} non lus` : undefined}
              className={cn('rounded-full px-3.5 py-2 text-sm font-semibold transition-colors', active ? (clear ? 'bg-white/20 text-white' : 'bg-[var(--forest)] text-[var(--forest-ink)]') : clear ? 'text-white/85 hover:bg-white/15 hover:text-white' : 'text-[var(--ink-700)] hover:bg-[var(--bg-muted)] hover:text-[var(--ink-950)]')}>{link.label}{isMessages && messagesBadge && <span aria-hidden="true" className="ms-1.5 inline-block min-w-4 rounded-full bg-[var(--brand)] px-1 text-center text-[10px] font-bold leading-4 text-[var(--brand-ink)]">{messagesBadge}</span>}</Link>
          })}
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          {user ? <>
            <Link href={isOrganizer ? '/events/create' : '/organizer-access'} className="hidden items-center gap-2 rounded-full bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] lg:inline-flex"><Plus className="h-4 w-4" />{isOrganizer ? t('createEvent') : 'Devenir organisateur'}</Link>
            <Link href="/notifications" aria-label={unread ? `Notifications, ${unread} non lues` : 'Notifications'} className={cn('icon-btn relative h-11 w-11', clear ? 'text-white hover:bg-white/15' : 'text-[var(--ink-700)]')}>
              <Bell className="h-5 w-5" />
              {unread != null && unread > 0 && <span className="absolute end-0 top-0 min-w-4 rounded-full bg-[var(--brand)] px-1 text-center text-[10px] font-bold leading-4 text-[var(--brand-ink)]">{unread > 99 ? '99+' : unread}</span>}
            </Link>
            <div ref={menuRef} className="relative">
              <button ref={triggerRef} onClick={() => setOpen(value => !value)} aria-label="Mon compte" aria-expanded={open} aria-controls="account-navigation" className={cn('flex min-h-11 items-center gap-2 rounded-full p-1 pe-2', clear ? 'text-white hover:bg-white/15' : 'hover:bg-[var(--bg-muted)]')}>
                <Avatar src={profile?.avatar_url} name={profile?.full_name ?? 'U'} size="sm" /><ChevronDown className="hidden h-4 w-4 sm:block" />
              </button>
              {open && <div id="account-navigation" className="absolute end-0 top-full mt-2 w-64 rounded-[var(--radius-xl)] border border-[var(--line)] bg-white p-2 shadow-[var(--shadow-soft)]">
                <p className="truncate border-b border-[var(--line)] px-3 py-3 text-sm font-semibold">{profile?.full_name ?? 'Mon compte'}</p>
                <nav aria-label="Mon compte" className="grid gap-1 py-2">
                  <Link href="/profile" onClick={close} className="account-link"><UserRound className="h-4 w-4" />{t('profile')}</Link>
                  <Link href="/dashboard" onClick={close} className="account-link"><LayoutDashboard className="h-4 w-4" />Tableau de bord</Link>
                  <Link href="/explore" onClick={close} className="account-link"><Compass className="h-4 w-4" />Explorer les sorties</Link>
                  {!isOrganizer && <Link href="/organizer-access" onClick={close} className="account-link"><Plus className="h-4 w-4" />Devenir organisateur</Link>}
                  {isAdmin && <Link href="/admin" onClick={close} className="account-link"><ShieldCheck className="h-4 w-4" />{t('admin')}</Link>}
                </nav>
                <button onClick={async () => { await signOut(); close() }} className="account-link w-full border-t border-[var(--line)] text-[var(--danger)]"><LogOut className="h-4 w-4" />{t('logout')}</button>
              </div>}
            </div>
          </> : <><Link href="/login" className={cn('rounded-full px-3.5 py-2.5 text-sm font-semibold', clear ? 'text-white hover:bg-white/15' : 'text-[var(--ink-800)] hover:bg-[var(--bg-muted)]')}>{t('login')}</Link><Link href="/register" className="hidden rounded-full bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] sm:block">{t('register')}</Link></>}
        </div>
      </div>
    </header>
  )
}
