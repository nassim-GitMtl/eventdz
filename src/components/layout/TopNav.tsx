'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Bell, Plus, Compass, LayoutDashboard, LogOut, UserRound, ShieldCheck, ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { useLocale } from '@/hooks/useLocale'
import { useAuth } from '@/hooks/useAuth'
import { useActivity } from '@/contexts/ActivityContext'
import { Avatar } from '@/components/ui/Avatar'

export function TopNav() {
  const { t } = useLocale()
  const { user, profile, isAdmin, isOrganizer, signOut } = useAuth()
  const { unread } = useActivity()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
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
  if (['/login', '/register', '/reset-password', '/auth/update-password', '/setup-profile'].some(path => pathname?.startsWith(path))) return null
  const close = () => setOpen(false)
  const links = [{ href: '/', label: t('home') }, { href: '/explore', label: t('explore') }, ...(user ? [{ href: '/messages', label: t('messages') }] : [])]
  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-[var(--line)] bg-white/95">
      <div className="page-shell flex h-20 items-center justify-between gap-4">
        <Link href="/" aria-label="EventDZ, accueil" className="flex shrink-0 items-center gap-2.5">
          <Compass className="h-7 w-7 text-[var(--brand-dark)]" strokeWidth={1.5} />
          <span className="font-display text-2xl">Event<span className="text-[var(--brand-dark)]">DZ</span></span>
        </Link>
        <nav aria-label="Navigation principale" className="hidden h-full items-center gap-6 md:flex">
          {links.map(link => {
            const active = pathname === link.href || (link.href !== '/' && pathname?.startsWith(link.href))
            return <Link key={link.href} href={link.href} aria-current={active ? 'page' : undefined}
              className={cn('flex h-full items-center border-b-2 px-1 text-sm font-semibold transition-colors', active ? 'border-[var(--brand-dark)] text-[var(--brand-dark)]' : 'border-transparent text-[var(--ink-700)] hover:text-[var(--ink-950)]')}>{link.label}</Link>
          })}
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          {user ? <>
            <Link href={isOrganizer ? '/events/create' : '/organizer-access'} className="hidden items-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-dark)] lg:inline-flex"><Plus className="h-4 w-4" />{isOrganizer ? t('createEvent') : 'Devenir organisateur'}</Link>
            <Link href="/notifications" aria-label={unread ? `Notifications, ${unread} non lues` : 'Notifications'} className="icon-btn relative h-11 w-11 text-[var(--ink-700)]">
              <Bell className="h-5 w-5" />
              {unread != null && unread > 0 && <span className="absolute end-0 top-0 min-w-4 rounded-full bg-[var(--brand-dark)] px-1 text-center text-[10px] font-semibold leading-4 text-white">{unread > 99 ? '99+' : unread}</span>}
            </Link>
            <div ref={menuRef} className="relative">
              <button ref={triggerRef} onClick={() => setOpen(value => !value)} aria-label="Mon compte" aria-expanded={open} aria-controls="account-navigation" className="flex min-h-11 items-center gap-2 rounded-xl p-1.5 hover:bg-[var(--bg-muted)]">
                <Avatar src={profile?.avatar_url} name={profile?.full_name ?? 'U'} size="sm" /><ChevronDown className="hidden h-4 w-4 sm:block" />
              </button>
              {open && <div id="account-navigation" className="absolute end-0 top-full mt-2 w-64 rounded-2xl border border-[var(--line)] bg-white p-2 shadow-[var(--shadow-soft)]">
                <p className="truncate border-b border-[var(--line)] px-3 py-3 text-sm font-semibold">{profile?.full_name ?? 'Mon compte'}</p>
                <nav aria-label="Mon compte" className="grid gap-1 py-2">
                  <Link href="/profile" onClick={close} className="account-link"><UserRound className="h-4 w-4" />{t('profile')}</Link>
                  <Link href="/dashboard" onClick={close} className="account-link"><LayoutDashboard className="h-4 w-4" />Tableau de bord</Link>
                  {!isOrganizer && <Link href="/organizer-access" onClick={close} className="account-link"><Plus className="h-4 w-4" />Devenir organisateur</Link>}
                  {isAdmin && <Link href="/admin" onClick={close} className="account-link"><ShieldCheck className="h-4 w-4" />{t('admin')}</Link>}
                </nav>
                <button onClick={async () => { await signOut(); close() }} className="account-link w-full border-t border-[var(--line)] text-[#a43226]"><LogOut className="h-4 w-4" />{t('logout')}</button>
              </div>}
            </div>
          </> : <><Link href="/login" className="rounded-xl px-3 py-2.5 text-sm font-semibold text-[var(--ink-700)]">{t('login')}</Link><Link href="/register" className="hidden rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-ink)] sm:block">{t('register')}</Link></>}
        </div>
      </div>
    </header>
  )
}
