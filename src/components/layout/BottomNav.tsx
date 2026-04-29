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

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-100 shadow-lg md:hidden safe-area-pb">
      <div className="flex items-center justify-around px-2 py-1.5 max-w-lg mx-auto">
        {navItems.map(({ href, icon: Icon, labelKey, highlight }) => {
          const isActive = pathname === href || (href !== '/' && pathname.startsWith(href))
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition-colors min-w-0',
                highlight
                  ? 'text-orange-500'
                  : isActive
                    ? 'text-orange-500'
                    : 'text-gray-400 hover:text-gray-600'
              )}
            >
              <Icon
                className={cn(
                  'w-5 h-5 transition-transform',
                  highlight && 'w-7 h-7',
                  isActive && 'scale-110'
                )}
                strokeWidth={isActive ? 2.5 : 1.8}
              />
              <span className="text-[10px] font-medium truncate">
                {t(labelKey)}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
