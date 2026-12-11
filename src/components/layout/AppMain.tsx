'use client'

import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

export function AppMain({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const standalone = ['/login', '/register', '/reset-password', '/auth/update-password', '/setup-profile'].some(path => pathname?.startsWith(path))
  return <main className={standalone ? 'min-h-dvh' : 'min-h-dvh pt-24 pb-24 sm:pt-28 md:pb-10'}>{children}</main>
}
