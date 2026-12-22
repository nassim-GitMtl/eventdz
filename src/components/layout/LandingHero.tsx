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

// Scene hero: the Algerian coast at golden hour carries the colour; the
// headline sits on the calm sea on the left, the search panel below it.
export function LandingHero({ search, wilaya, onSearchChange, onWilayaChange, onSearch }: LandingHeroProps) {
  const { t, locale } = useLocale()

  return (
    <section className="eventdz-hero relative isolate overflow-hidden bg-[var(--ink-950)]">
      <Image
        src="/hero-coastline-wide.jpg"
        alt="Côte méditerranéenne algérienne au coucher du soleil"
        fill
        priority
        sizes="(max-width: 1240px) 100vw, 1240px"
        className="-z-20 object-cover object-[30%_60%] sm:object-[center_60%]"
      />
      {/* Neutral scrims keep white text legible over the bright sky */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-[rgba(22,16,12,0.86)] via-[rgba(22,16,12,0.42)] to-[rgba(22,16,12,0.08)]" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 hidden bg-gradient-to-r from-[rgba(22,16,12,0.5)] to-transparent sm:block rtl:bg-gradient-to-l" />

      <div className="px-5 pb-6 pt-28 sm:px-8 sm:pb-8 sm:pt-36 md:px-10 lg:pt-44">
        <p className="mb-3 flex items-center gap-2 text-sm text-white/80">
          <MapPin className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          {t('heroPlace')}
        </p>
        <h1 className="eventdz-hero-title max-w-[18ch] font-display text-[1.75rem] leading-[1.08] text-white sm:text-[2.75rem] lg:text-[3.5rem]">
          {t('homeBrowseTitle')}
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
          {t('homeBrowseSubtitle')}
        </p>

        <form role="search" onSubmit={event => { event.preventDefault(); onSearch() }}
          className="eventdz-hero-search mt-6 grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-[var(--radius-xl)] bg-white p-2 shadow-[0_16px_40px_rgba(0,0,0,0.22)] sm:max-w-3xl sm:grid-cols-[minmax(0,1fr)_minmax(160px,220px)_auto]">
          <div className="relative col-span-2 sm:col-span-1">
            <label htmlFor="home-trip-search" className="sr-only">{t('searchPlaceholder')}</label>
            <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-500)]" aria-hidden="true" />
            <input id="home-trip-search" type="search" value={search} onChange={event => onSearchChange(event.target.value)}
              placeholder={t('searchPlaceholder')}
              className="h-12 w-full rounded-[var(--radius-md)] bg-transparent pe-4 ps-11 text-sm text-[var(--ink-950)] outline-none focus:bg-[var(--bg-app)] focus:ring-2 focus:ring-[var(--brand-glow)]" />
          </div>
          <div className="relative min-w-0 sm:border-s sm:border-[var(--line)]">
            <label htmlFor="home-trip-wilaya" className="sr-only">{t('allWilayas')}</label>
            <MapPin className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-500)]" aria-hidden="true" />
            <select id="home-trip-wilaya" value={wilaya} onChange={event => onWilayaChange(event.target.value)}
              className="h-12 w-full rounded-[var(--radius-md)] bg-transparent pe-3 ps-10 text-sm text-[var(--ink-800)] outline-none focus:bg-[var(--bg-app)] focus:ring-2 focus:ring-[var(--brand-glow)]">
              <option value="">{t('allWilayas')}</option>
              {WILAYAS.map(w => <option key={w.id} value={w.id}>{w.code} · {w[`name_${locale}`]}</option>)}
            </select>
          </div>
          <button type="submit" aria-label={t('explore')}
            className="eventdz-hero-submit inline-flex h-12 items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--brand-dark)] bg-[image:var(--brand-gradient)] px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-dark)]">
            {t('explore')} <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          </button>
        </form>
      </div>
    </section>
  )
}
