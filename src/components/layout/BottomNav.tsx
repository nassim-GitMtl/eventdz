'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Search, PlusCircle, MessageSquare, User } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLocale } from '@/hooks/useLocale'

const navItems = [
  { href: '/', icon: Home, labelKey: 'home' as const },
  { href: '/explore', icon: Search, labelKey: 'explore' as const },
  { href: '/events/create', icon: PlusCircle, labelKey: 'create' as const, highlight: true },
  { href: '/messages', icon: MessageSquare, labelKey: 'messages' as const },
  { href: '/profile', icon: User, labelKey: 'profile' as const },
]

export function BottomNav() {
  const pathname = usePathname()
  const { t } = useLocale()
  const hideChrome = pathname != null && (
    pathname.startsWith('/login')
    || pathname.startsWith('/register')
    || pathname.startsWith('/reset-password')
    || pathname.startsWith('/setup-profile')
    || pathname.startsWith('/dashboard')
    || pathname.startsWith('/admin')
  )

  if (hideChrome) return null

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 safe-area-pb md:hidden">
      <div className="page-shell pb-2.5">
        <div className="surface-panel relative flex items-end justify-around rounded-[30px] px-2 pt-2 pb-1.5">
          {navItems.map(({ href, icon: Icon, labelKey, highlight }) => {
            const isActive = pathname === href || (href !== '/' && (pathname?.startsWith(href) ?? false))

            if (highlight) {
              return (
                <Link
                  key={href}
                  href={href}
                  className="flex flex-col items-center -mt-4"
                >
                  <div className="flex h-[3.25rem] w-[3.25rem] items-center justify-center rounded-[22px] bg-[linear-gradient(135deg,var(--brand),#ea9258)] shadow-[0_18px_36px_rgba(216,109,56,0.22)] transition-all active:scale-95 sm:h-14 sm:w-14">
                    <Icon className="h-6 w-6 text-white" strokeWidth={2.1} />
                  </div>
                  <span className="mt-1 text-[10px] font-semibold text-[var(--brand-dark)]">
                    {t(labelKey)}
                  </span>
                </Link>
              )
            }

            return (
              <Link
                key={href}
                href={href}
                className="group relative flex min-w-0 flex-col items-center gap-1 px-3 py-1"
              >
                <div className={cn(
                  'flex h-[2.375rem] w-[2.375rem] items-center justify-center rounded-2xl transition-all duration-200 sm:h-10 sm:w-10',
                  isActive ? 'bg-white shadow-[0_10px_24px_rgba(69,49,27,0.08)]' : 'group-active:bg-white/70'
                )}>
                  <Icon
                    className={cn(
                      'h-5 w-5 transition-all duration-200',
                      isActive ? 'scale-110 text-[var(--brand-dark)]' : 'text-[var(--ink-500)] group-hover:text-[var(--ink-800)]'
                    )}
                    strokeWidth={isActive ? 2.3 : 1.9}
                  />
                </div>
                <span className={cn(
                  'truncate text-[10px] font-medium transition-colors',
                  isActive ? 'text-[var(--brand-dark)]' : 'text-[var(--ink-500)]'
                )}>
                  {t(labelKey)}
                </span>
                {isActive && (
                  <span className="absolute bottom-0 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[var(--brand)]" />
                )}
              </Link>
            )
          })}
        </div>
      </div>
    </nav>
  )
}
