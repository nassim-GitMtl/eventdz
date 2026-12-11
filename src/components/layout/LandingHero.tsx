'use client'

import Image from 'next/image'
import { Search, MapPin, ArrowRight } from 'lucide-react'
import { useLocale } from '@/hooks/useLocale'
import { WILAYAS } from '@/data/wilayas'

interface LandingHeroProps {
  search: string
  wilaya: string
  onSearchChange: (value: string) => void
  onWilayaChange: (value: string) => void
  onSearch: () => void
}

export function LandingHero({ search, wilaya, onSearchChange, onWilayaChange, onSearch }: LandingHeroProps) {
  const { t, locale } = useLocale()

  return (
    <section className="eventdz-hero border-b border-[var(--line)] bg-[#f5f2eb] px-4 py-5 sm:px-6 sm:py-6 md:px-10">
      <div className="flex items-center justify-between gap-6">
        <div className="min-w-0">
          <h1 className="eventdz-hero-title font-display text-[1.75rem] leading-tight text-[var(--ink-950)] sm:text-[2.25rem]">
            {t('homeBrowseTitle')}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--ink-700)]">
            {t('homeBrowseSubtitle')}
          </p>
        </div>
        <div className="relative hidden h-28 w-52 shrink-0 overflow-hidden rounded-xl lg:block">
          <Image src="/hero-coastline.png" alt="" fill sizes="208px" className="object-cover" />
        </div>
      </div>

      <form role="search" onSubmit={event => { event.preventDefault(); onSearch() }}
        className="eventdz-hero-search mt-5 grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(160px,220px)_auto]">
        <div className="relative col-span-2 sm:col-span-1">
          <label htmlFor="home-trip-search" className="sr-only">{t('searchPlaceholder')}</label>
          <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-500)]" aria-hidden="true" />
          <input id="home-trip-search" type="search" value={search} onChange={event => onSearchChange(event.target.value)}
            placeholder={t('searchPlaceholder')}
            className="h-12 w-full rounded-xl border border-[var(--line-strong)] bg-white pe-4 ps-11 text-sm text-[var(--ink-950)] outline-none focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand-glow)]" />
        </div>
        <div className="relative min-w-0">
          <label htmlFor="home-trip-wilaya" className="sr-only">{t('allWilayas')}</label>
          <MapPin className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-500)]" aria-hidden="true" />
          <select id="home-trip-wilaya" value={wilaya} onChange={event => onWilayaChange(event.target.value)}
            className="h-12 w-full rounded-xl border border-[var(--line-strong)] bg-white pe-3 ps-10 text-sm text-[var(--ink-800)] outline-none focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand-glow)]">
            <option value="">{t('allWilayas')}</option>
            {WILAYAS.map(w => <option key={w.id} value={w.id}>{w[`name_${locale}`]}</option>)}
          </select>
        </div>
        <button type="submit" aria-label={t('explore')}
          className="eventdz-hero-submit inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[var(--brand-dark)] bg-[image:var(--brand-gradient)] px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-dark)]">
          {t('explore')} <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
        </button>
      </form>
    </section>
  )
}
