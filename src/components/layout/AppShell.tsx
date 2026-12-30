'use client'

import Link from 'next/link'
import { House, type LucideIcon } from 'lucide-react'
import { Logo } from '@/components/layout/Logo'
import { Avatar } from '@/components/ui/Avatar'
import { useAuth } from '@/hooks/useAuth'
import { useLocale } from '@/hooks/useLocale'
import { cn } from '@/lib/utils'

export interface ShellItem { key: string; label: string; icon: LucideIcon; count?: number; href?: string }

// Pages drawn inside the shell are listed by isShellRoute() in src/lib/organizer-nav.ts.

function Count({ value }: { value?: number }) {
  return value ? <span className="rounded-full bg-[var(--brand)] px-2 text-[11px] font-semibold leading-5 tabular-nums text-[var(--brand-ink)]">{value}</span> : null
}

export function AppShell({ title, subtitle, items, active, onSelect, action, headerExtra, mobileTabs = true, children }: {
  title: string
  subtitle?: React.ReactNode
  items: ShellItem[]
  active: string
  onSelect?: (key: string) => void
  /** The pill row on phones; off where the bottom bar already navigates. */
  mobileTabs?: boolean
  action?: React.ReactNode
  headerExtra?: React.ReactNode
  children: React.ReactNode
}) {
  const { profile } = useAuth()
  const { t } = useLocale()
  return (
    <div className="lg:ps-[248px]">
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-[248px] flex-col bg-[var(--forest)] text-[var(--forest-ink)] lg:flex">
        <Link href="/" className="px-6 pb-6 pt-7">
          <Logo tone="light" />
        </Link>
        {action && <div className="px-4 pb-5 [&>a]:block [&_button]:w-full">{action}</div>}
        <nav aria-label={title} className="min-h-0 flex-1 overflow-y-auto px-3">
          <ul className="space-y-1">
            {items.map(item => {
              const className = cn('flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-start text-sm font-semibold transition-colors',
                active === item.key ? 'bg-[var(--forest-2)] text-white' : 'text-[var(--forest-ink)]/75 hover:bg-white/5 hover:text-white')
              const content = <>
                <item.icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                <Count value={item.count} />
              </>
              return <li key={item.key}>
                {item.href ? <Link href={item.href} aria-current={active === item.key ? 'page' : undefined} className={className}>{content}</Link>
                  : <button type="button" onClick={() => onSelect?.(item.key)} aria-current={active === item.key ? 'page' : undefined} className={className}>{content}</button>}
              </li>
            })}
          </ul>
        </nav>
        <div className="space-y-3 border-t border-white/10 p-4">
          <Link href="/" className="flex items-center gap-3 rounded-[var(--radius-md)] px-2 py-2 text-sm font-semibold text-[var(--forest-ink)]/75 transition-colors hover:bg-white/5 hover:text-white">
            <House className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
            {t('home')}
          </Link>
          {profile && (
            <div className="flex items-center gap-3 px-2">
              <Avatar src={profile.avatar_url} name={profile.full_name} size="sm" />
              <span className="min-w-0 truncate text-sm font-semibold text-white">{profile.full_name}</span>
            </div>
          )}
        </div>
      </aside>

      <div className="page-shell py-6 pb-24 md:pb-10 lg:py-10">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="section-title-lg">{title}</h1>
            {subtitle && <div className="mt-2 text-sm text-[var(--ink-700)]">{subtitle}</div>}
          </div>
          {(headerExtra || action) && (
            <div className="flex flex-wrap items-center gap-2">
              {action && <div className="lg:hidden">{action}</div>}
              {headerExtra}
            </div>
          )}
        </header>
        {mobileTabs && <nav aria-label={title} className="-mx-3 mb-6 overflow-x-auto no-scrollbar px-3 lg:hidden">
          <ul className="flex min-w-max gap-2">
            {items.map(item => (
              <li key={item.key}>
                <button type="button" onClick={() => onSelect?.(item.key)} aria-current={active === item.key ? 'page' : undefined}
                  className={cn('flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors',
                    active === item.key ? 'bg-[var(--forest)] text-[var(--forest-ink)]' : 'bg-white text-[var(--ink-800)] ring-1 ring-inset ring-[var(--line)] hover:bg-[var(--bg-muted)]')}>
                  <item.icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  {item.label}
                  <Count value={item.count} />
                </button>
              </li>
            ))}
          </ul>
        </nav>}
        {children}
      </div>
    </div>
  )
}
