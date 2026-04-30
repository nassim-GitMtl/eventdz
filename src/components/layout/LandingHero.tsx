'use client'

import Image from 'next/image'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search, MapPin, ArrowRight } from 'lucide-react'
import { useLocale } from '@/hooks/useLocale'
import { WILAYAS } from '@/data/wilayas'

export function LandingHero() {
  const { t } = useLocale()
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [wilaya, setWilaya] = useState('')

  const handleSearch = (nextSearch = search, nextWilaya = wilaya) => {
    const params = new URLSearchParams()
    if (nextSearch) params.set('q', nextSearch)
    if (nextWilaya) params.set('wilaya', nextWilaya)
    router.push(`/explore?${params.toString()}`)
  }

  const titleWords = t('heroTitle').split(' ')
  const accentIndex = Math.max(2, titleWords.length - 3)
  const leadingTitle = titleWords.slice(0, accentIndex).join(' ')
  const accentTitle = titleWords.slice(accentIndex).join(' ')

  return (
    <section className="eventdz-hero relative border-b border-[rgba(140,108,76,0.14)] bg-[linear-gradient(180deg,rgba(255,250,243,0.92),rgba(255,248,240,0.85))] px-4 pt-5 sm:px-6 sm:pt-8 md:px-10 md:pt-10">
      <div className="eventdz-hero-grid grid min-h-[420px] gap-4 lg:grid-cols-[0.46fr_0.54fr] lg:gap-0">
        <div className="eventdz-hero-copy relative z-10 flex items-center py-4 sm:py-8 lg:py-12">
          <div className="max-w-[28rem]">
            <h1 className="eventdz-hero-title font-display animate-fade-up text-[clamp(2.35rem,13vw,4.9rem)] leading-[0.94] text-[var(--ink-950)] sm:text-[clamp(3rem,6vw,4.9rem)]">
              <span>{leadingTitle}</span>{' '}
              <span>{accentTitle}</span>
            </h1>
            <p className="eventdz-hero-subtitle animate-fade-up delay-100 mt-3 max-w-md text-[0.98rem] leading-7 text-[var(--ink-700)] sm:mt-4 sm:text-[1.01rem] sm:leading-8">
              {t('heroSubtitle')}
            </p>
          </div>
        </div>

        <div className="eventdz-hero-image relative min-h-[210px] overflow-hidden rounded-[26px] sm:min-h-[300px] lg:rounded-none lg:rounded-tl-[36px]">
          <Image
            src="/hero-coastline.png"
            alt="Ville cotiere au coucher du soleil"
            fill
            priority
            sizes="(max-width: 1023px) 100vw, 54vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(255,248,240,0.35),transparent_32%,rgba(0,0,0,0.06))]" />
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-[radial-gradient(110%_150px_at_50%_0,transparent_60%,rgba(255,252,247,0.94)_61%)]" />

      <div className="eventdz-hero-search relative z-10 pb-5 sm:-mb-6 sm:translate-y-1/2 sm:pb-6">
        <div className="mx-auto w-full max-w-[62rem] rounded-[24px] border border-[rgba(140,108,76,0.14)] bg-white/96 p-2 shadow-[0_22px_45px_rgba(69,49,27,0.12)] sm:rounded-[26px]">
          <div className="eventdz-hero-search-grid grid grid-cols-[minmax(0,1fr)_auto] gap-2 lg:grid-cols-[minmax(0,1fr)_220px_auto]">
            <div className="eventdz-hero-query order-1 flex items-center gap-3 rounded-[20px] px-4 py-3">
              <Search className="h-4 w-4 flex-shrink-0 text-[var(--ink-500)]" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSearch()}
                placeholder={t('searchPlaceholder')}
                className="w-full bg-transparent text-sm text-[var(--ink-950)] placeholder:text-[var(--ink-500)] focus:outline-none"
              />
            </div>

            <button
              onClick={() => handleSearch()}
              className="eventdz-hero-submit order-2 inline-flex min-w-[3.25rem] items-center justify-center gap-2 rounded-[20px] bg-[linear-gradient(135deg,var(--brand),#ea9258)] px-4 py-3 text-sm font-semibold text-white shadow-[0_14px_30px_rgba(216,109,56,0.18)] transition-all duration-200 hover:-translate-y-0.5 lg:order-3 lg:px-6"
            >
              <span className="hidden lg:inline">{t('explore')}</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <div className="eventdz-hero-location order-3 col-span-2 flex items-center gap-3 rounded-[20px] border border-[rgba(140,108,76,0.12)] px-4 py-3 lg:order-2 lg:col-span-1">
              <MapPin className="h-4 w-4 flex-shrink-0 text-[var(--ink-500)]" />
              <select
                value={wilaya}
                onChange={e => setWilaya(e.target.value)}
                className="w-full bg-transparent text-sm text-[var(--ink-800)] focus:outline-none"
              >
                <option value="">{t('allWilayas')}</option>
                {WILAYAS.map(w => (
                  <option key={w.id} value={w.id}>{w.name_fr}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
