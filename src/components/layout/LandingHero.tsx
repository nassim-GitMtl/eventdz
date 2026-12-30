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

// Full-bleed scene: the Algerian coast at golden hour runs edge to edge under
// the clear top bar; the headline and the search sit on the calm sea.
export function LandingHero({ search, wilaya, onSearchChange, onWilayaChange, onSearch }: LandingHeroProps) {
  const { t, locale } = useLocale()

  return (
    <section className="eventdz-hero relative isolate flex min-h-[560px] items-end overflow-hidden bg-[var(--forest)] lg:min-h-[600px]">
      <Image
        src="/hero-coastline-wide.jpg"
        alt="Côte méditerranéenne algérienne au coucher du soleil"
        fill
        priority
        sizes="100vw"
        className="-z-20 object-cover object-[30%_60%] sm:object-[center_60%]"
      />
      {/* Neutral scrims keep white text legible over the bright sky */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-b from-black/40 via-black/15 to-black/65" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 hidden bg-gradient-to-r from-black/45 to-transparent sm:block rtl:bg-gradient-to-l" />

      <div className="page-shell pb-10 pt-32 sm:pb-14 lg:pb-16">
        <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-[0.8125rem] font-medium text-white">
          <MapPin className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          {t('heroPlace')}
        </p>
        <h1 className="eventdz-hero-title max-w-[14ch] font-display text-[2.75rem] leading-[0.95] text-white sm:text-[4rem] lg:text-[5.25rem] lg:leading-[0.92]">
          {t('homeBrowseTitle')}
        </h1>
        <p className="mt-4 max-w-xl text-[0.9375rem] leading-relaxed text-white/90 sm:text-[1.0625rem]">
          {t('homeBrowseSubtitle')}
        </p>

        <form role="search" onSubmit={event => { event.preventDefault(); onSearch() }}
          className="eventdz-hero-search mt-7 grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-[var(--radius-xl)] bg-white p-2 shadow-[0_20px_50px_rgba(0,0,0,0.25)] sm:max-w-3xl sm:grid-cols-[minmax(0,1fr)_minmax(160px,220px)_auto]">
          <div className="relative col-span-2 sm:col-span-1">
            <label htmlFor="home-trip-search" className="sr-only">{t('searchPlaceholder')}</label>
            <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-500)]" aria-hidden="true" />
            <input id="home-trip-search" type="search" value={search} onChange={event => onSearchChange(event.target.value)}
              placeholder={t('searchPlaceholder')}
              className="h-12 w-full rounded-[var(--radius-md)] bg-transparent pe-4 ps-11 text-[0.9375rem] text-[var(--ink-950)] outline-none focus:bg-[var(--bg-app)] focus:ring-2 focus:ring-[var(--brand-glow)]" />
          </div>
          <div className="relative min-w-0 sm:border-s sm:border-[var(--line)]">
            <label htmlFor="home-trip-wilaya" className="sr-only">{t('allWilayas')}</label>
            <MapPin className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-500)]" aria-hidden="true" />
            <select id="home-trip-wilaya" value={wilaya} onChange={event => onWilayaChange(event.target.value)}
              className="h-12 w-full rounded-[var(--radius-md)] bg-transparent pe-3 ps-10 text-[0.9375rem] text-[var(--ink-800)] outline-none focus:bg-[var(--bg-app)] focus:ring-2 focus:ring-[var(--brand-glow)]">
              <option value="">{t('allWilayas')}</option>
              {WILAYAS.map(w => <option key={w.id} value={w.id}>{w.code} · {w[`name_${locale}`]}</option>)}
            </select>
          </div>
          <button type="submit" aria-label={t('explore')}
            className="eventdz-hero-submit inline-flex h-12 items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--brand)] px-5 text-[0.9375rem] font-semibold text-[var(--brand-ink)] transition-colors hover:bg-[var(--brand-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-dark)]">
            {t('explore')} <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          </button>
        </form>
      </div>
    </section>
  )
}
