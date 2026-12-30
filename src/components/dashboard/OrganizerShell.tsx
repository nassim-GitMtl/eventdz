'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { LayoutDashboard, CalendarDays, Wallet, Star, BarChart2, PlusCircle, type LucideIcon } from 'lucide-react'
import { AppShell, type ShellItem } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { useAuth } from '@/hooks/useAuth'
import { useLocale } from '@/hooks/useLocale'
import { ORGANIZER_SIDEBAR, activeHref } from '@/lib/organizer-nav'

const ICONS: Record<string, LucideIcon> = { overview: LayoutDashboard, outings: CalendarDays, payments: Wallet, reviews: Star, stats: BarChart2 }
const ITEMS: ShellItem[] = ORGANIZER_SIDEBAR.map(item => ({ key: item.key, href: item.href, label: item.label, icon: ICONS[item.key] }))

/** The organizer's pages: sidebar links on desktop, the bottom bar on phones. */
export function OrganizerShell({ title, subtitle, headerExtra, children }: {
  title: string
  subtitle?: React.ReactNode
  headerExtra?: React.ReactNode
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const { isOrganizer, loading } = useAuth()
  const { t } = useLocale()
  const current = activeHref(pathname ?? '', ORGANIZER_SIDEBAR.map(item => item.href))
  const active = ORGANIZER_SIDEBAR.find(item => item.href === current)?.key ?? 'overview'
  return (
    <AppShell
      title={title}
      subtitle={subtitle}
      items={ITEMS}
      active={active}
      mobileTabs={false}
      headerExtra={isOrganizer ? headerExtra : undefined}
      action={isOrganizer ? <Link href="/events/create"><Button><PlusCircle className="h-4 w-4" aria-hidden="true" />{t('createEvent')}</Button></Link> : undefined}
    >
      {loading ? null : isOrganizer ? children : (
        <EmptyState icon="📅" title="Espace organisateur"
          description="Devenez organisateur pour publier vos sorties et suivre vos paiements."
          action={{ label: 'Demander un accès', onClick: () => router.push('/organizer-access') }} />
      )}
    </AppShell>
  )
}
