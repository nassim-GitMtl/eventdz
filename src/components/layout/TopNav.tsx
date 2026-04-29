'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Search, Bell, PlusCircle, LogIn, Settings } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLocale } from '@/hooks/useLocale'
import { useAuth } from '@/hooks/useAuth'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { useState } from 'react'

export function TopNav() {
  const { t } = useLocale()
  const { user, profile, isAdmin, signOut } = useAuth()
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)

  const navLinks = [
    { href: '/', label: t('home') },
    { href: '/explore', label: t('explore') },
  ]

  return (
    <header className="fixed top-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-100 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 flex-shrink-0">
          <span className="text-2xl">🎉</span>
          <span className="font-bold text-xl text-gray-900">
            Event<span className="text-orange-500">DZ</span>
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-1">
          {navLinks.map(link => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                'px-4 py-2 rounded-xl text-sm font-medium transition-colors',
                pathname === link.href
                  ? 'bg-orange-50 text-orange-600'
                  : 'text-gray-600 hover:bg-gray-50'
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Right actions */}
        <div className="flex items-center gap-2">
          <Link href="/explore" className="p-2 rounded-xl hover:bg-gray-100 text-gray-600 md:hidden">
            <Search className="w-5 h-5" />
          </Link>

          {user ? (
            <>
              <Link
                href="/events/create"
                className="hidden md:flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-sm font-medium transition-colors"
              >
                <PlusCircle className="w-4 h-4" />
                {t('createEvent')}
              </Link>

              <Link href="/notifications" className="relative p-2 rounded-xl hover:bg-gray-100 text-gray-600">
                <Bell className="w-5 h-5" />
              </Link>

              <div className="relative">
                <button
                  onClick={() => setMenuOpen(!menuOpen)}
                  className="flex items-center gap-2 p-1 rounded-xl hover:bg-gray-100"
                >
                  <Avatar src={profile?.avatar_url} name={profile?.full_name ?? 'U'} size="sm" />
                </button>

                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                    <div className="absolute right-0 top-12 w-48 bg-white rounded-xl shadow-lg border border-gray-100 z-20 overflow-hidden">
                      <div className="px-4 py-3 border-b border-gray-50">
                        <p className="font-medium text-sm text-gray-900 truncate">{profile?.full_name}</p>
                        <p className="text-xs text-gray-500 truncate">{profile?.email}</p>
                      </div>
                      <nav className="py-1">
                        <Link href="/profile" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
                          <span>👤</span> {t('profile')}
                        </Link>
                        <Link href="/dashboard" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
                          <span>📊</span> Dashboard
                        </Link>
                        {isAdmin && (
                          <Link href="/admin" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
                            <Settings className="w-4 h-4" /> {t('admin')}
                          </Link>
                        )}
                        <button
                          onClick={() => { signOut(); setMenuOpen(false) }}
                          className="flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 w-full text-left"
                        >
                          <span>🚪</span> {t('logout')}
                        </button>
                      </nav>
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/login">
                <Button variant="ghost" size="sm" className="hidden sm:flex">
                  {t('login')}
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="primary" size="sm" className="sm:hidden">
                  <LogIn className="w-4 h-4" />
                </Button>
              </Link>
              <Link href="/register">
                <Button size="sm" className="hidden sm:flex">{t('register')}</Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
