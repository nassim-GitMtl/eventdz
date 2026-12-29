'use client'

import Image from 'next/image'
import Link from 'next/link'
import { Logo } from '@/components/layout/Logo'
import { useLocale } from '@/hooks/useLocale'
import { cn } from '@/lib/utils'

// Sign-in pages: the coast photo on the start side at lg+, the form on the other.
export function AuthShell({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  const { t } = useLocale()
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="relative isolate hidden overflow-hidden bg-[var(--forest)] lg:block">
        <Image src="/hero-coastline.jpg" alt="" fill priority sizes="50vw" className="-z-10 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/70 via-black/20 to-black/30" />
        <Link href="/" className="absolute start-10 top-10">
          <Logo tone="light" />
        </Link>
        <p className="absolute bottom-12 start-10 end-10 max-w-[14ch] font-display text-[3.5rem] leading-[0.95] text-white">
          {t('homeBrowseTitle')}
        </p>
      </aside>
      <div className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className={cn('w-full animate-fade-up', wide ? 'max-w-lg' : 'max-w-[24rem]')}>
          <Link href="/" className="mb-8 inline-flex lg:hidden">
            <Logo />
          </Link>
          {children}
        </div>
      </div>
    </div>
  )
}
