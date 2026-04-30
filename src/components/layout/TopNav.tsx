'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Search, Bell, PlusCircle, LogIn, Settings, ChevronDown, Sparkles, LayoutDashboard, LogOut, UserRound } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLocale } from '@/hooks/useLocale'
import { useAuth } from '@/hooks/useAuth'
import { Avatar } from '@/components/ui/Avatar'
import { useState } from 'react'

export function TopNav() {
  const { t } = useLocale()
  const { user, profile, isAdmin, signOut } = useAuth()
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)
  const hideChrome = pathname != null && (
    pathname.startsWith('/login')
    || pathname.startsWith('/register')
    || pathname.startsWith('/reset-password')
    || pathname.startsWith('/setup-profile')
  )

  const navLinks = [
    { href: '/', label: t('home') },
    { href: '/explore', label: t('explore') },
    ...(user ? [{ href: '/messages', label: t('messages') }] : []),
  ]

  if (hideChrome) return null

  return (
    <header className="fixed inset-x-0 top-0 z-40">
      <div className="page-shell pt-3 sm:pt-4">
        <div className="glass flex h-14 items-center justify-between gap-3 rounded-[28px] px-3 sm:h-16 sm:px-4">

          {/* Logo */}
          <Link href="/" className="group flex flex-shrink-0 items-center gap-2.5 sm:gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#cd5e31,#f0ad6e)] text-white shadow-[0_16px_32px_rgba(216,109,56,0.24)] sm:h-11 sm:w-11">
              <div className="absolute inset-[5px] rounded-[14px] border border-white/35" />
              <Sparkles className="relative h-4 w-4 transition-transform duration-300 group-hover:rotate-12" />
            </div>
            <span className="font-display text-[1.5rem] text-[var(--ink-950)] sm:text-[1.65rem]">
              Event<span className="text-gradient">DZ</span>
            </span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden items-center gap-1 rounded-full bg-white/40 p-1 md:flex">
            {navLinks.map(link => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'relative inline-flex h-11 items-center rounded-full px-4 text-sm font-semibold transition-all duration-200',
                  pathname === link.href || (link.href !== '/' && (pathname?.startsWith(link.href) ?? false))
                    ? 'bg-white text-[var(--brand-dark)] shadow-[0_10px_22px_rgba(69,49,27,0.08)]'
                    : 'text-[var(--ink-700)] hover:bg-white/70 hover:text-[var(--ink-950)]'
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-1 sm:gap-1.5">
            <Link
              href="/explore"
              className="rounded-full p-2 text-[var(--ink-700)] transition-colors hover:bg-white/70 hover:text-[var(--ink-950)] md:hidden"
              aria-label="Search"
            >
              <Search className="h-5 w-5" />
            </Link>

            {user ? (
              <>
                <Link
                  href="/events/create"
                  className="btn-glow hidden items-center gap-2 rounded-full bg-[linear-gradient(135deg,var(--brand),#ea9258)] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_14px_28px_rgba(216,109,56,0.18)] transition-all duration-200 hover:-translate-y-0.5 md:flex"
                >
                  <PlusCircle className="h-4 w-4" />
                  {t('createEvent')}
                </Link>

                <Link
                  href="/notifications"
                  className="relative rounded-full p-2 text-[var(--ink-700)] transition-colors hover:bg-white/70 hover:text-[var(--ink-950)] sm:p-2.5"
                  aria-label="Notifications"
                >
                  <Bell className="h-5 w-5" />
                </Link>

                <div className="relative">
                  <button
                    onClick={() => setMenuOpen(!menuOpen)}
                    className="flex items-center gap-2 rounded-full px-2 py-1.5 transition-colors hover:bg-white/70"
                  >
                    <Avatar src={profile?.avatar_url} name={profile?.full_name ?? 'U'} size="sm" />
                    <ChevronDown className={cn('hidden h-3.5 w-3.5 text-[var(--ink-500)] transition-transform duration-200 sm:block', menuOpen && 'rotate-180')} />
                  </button>

                  {menuOpen && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                      <div className="surface-panel absolute right-0 top-full z-20 mt-3 w-60 overflow-hidden rounded-[28px] animate-scale-in">
                        <div className="border-b border-[rgba(117,88,59,0.12)] bg-[linear-gradient(135deg,rgba(247,223,202,0.8),rgba(255,248,238,0.78))] px-4 py-3.5">
                          <p className="truncate text-sm font-semibold text-[var(--ink-950)]">{profile?.full_name}</p>
                          <p className="mt-0.5 truncate text-xs text-[var(--ink-700)]">{profile?.email}</p>
                        </div>
                        <nav className="p-2">
                          <Link href="/profile" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm text-[var(--ink-800)] transition-colors hover:bg-white/70">
                            <UserRound className="h-4 w-4 text-[var(--ink-500)]" /> {t('profile')}
                          </Link>
                          <Link href="/dashboard" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm text-[var(--ink-800)] transition-colors hover:bg-white/70">
                            <LayoutDashboard className="h-4 w-4 text-[var(--ink-500)]" /> Dashboard
                          </Link>
                          {isAdmin && (
                            <Link href="/admin" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm text-[var(--ink-800)] transition-colors hover:bg-white/70">
                              <Settings className="h-4 w-4 text-[var(--ink-500)]" /> {t('admin')}
                            </Link>
                          )}
                          <div className="my-2 h-px bg-[rgba(117,88,59,0.12)]" />
                          <button
                            onClick={() => { signOut(); setMenuOpen(false) }}
                            className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-sm text-[#bf442d] transition-colors hover:bg-[#fff3ef]"
                          >
                            <LogOut className="h-4 w-4" /> {t('logout')}
                          </button>
                        </nav>
                      </div>
                    </>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link href="/login" className="hidden rounded-full px-4 py-2.5 text-sm font-semibold text-[var(--ink-700)] transition-colors hover:bg-white/70 hover:text-[var(--ink-950)] sm:block">
                  {t('login')}
                </Link>
                <Link href="/login" className="rounded-full p-2.5 text-[var(--ink-700)] transition-colors hover:bg-white/70 sm:hidden">
                  <LogIn className="h-5 w-5" />
                </Link>
                <Link href="/register" className="btn-glow hidden rounded-full bg-[linear-gradient(135deg,var(--brand),#ea9258)] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_14px_28px_rgba(216,109,56,0.18)] transition-all duration-200 hover:-translate-y-0.5 sm:block">
                  {t('register')}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
