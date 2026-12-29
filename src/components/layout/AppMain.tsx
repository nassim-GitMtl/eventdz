'use client'

import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { SHELL_ROUTES } from '@/components/layout/AppShell'

export function AppMain({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const standalone = ['/login', '/register', '/reset-password', '/auth/update-password', '/setup-profile'].some(path => pathname?.startsWith(path))
  // The home hero runs under the clear top bar, so it gets no top padding.
  const home = pathname === '/'
  // Dashboard and admin: the top bar hides at lg+, where the shell's sidebar takes over.
  const shell = (SHELL_ROUTES as readonly string[]).includes(pathname ?? '')
  return <main className={standalone ? 'min-h-dvh' : home ? 'min-h-dvh pb-20 md:pb-0' : shell ? 'min-h-dvh pt-20 lg:pt-0' : 'min-h-dvh pt-24 pb-24 sm:pt-28 md:pb-10'}>{children}</main>
}
