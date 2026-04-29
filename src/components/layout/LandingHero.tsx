'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search, MapPin, Calendar } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useLocale } from '@/hooks/useLocale'
import { WILAYAS } from '@/data/wilayas'

export function LandingHero() {
  const { t } = useLocale()
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [wilaya, setWilaya] = useState('')

  const handleSearch = () => {
    const params = new URLSearchParams()
    if (search) params.set('q', search)
    if (wilaya) params.set('wilaya', wilaya)
    router.push(`/explore?${params.toString()}`)
  }

  return (
    <section className="relative bg-gradient-to-br from-orange-500 via-orange-600 to-amber-600 text-white overflow-hidden">
      {/* Background pattern */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-10 right-10 w-40 h-40 rounded-full bg-white blur-3xl" />
        <div className="absolute bottom-10 left-10 w-60 h-60 rounded-full bg-white blur-3xl" />
        <div className="absolute top-1/2 left-1/2 w-80 h-80 rounded-full bg-white blur-3xl transform -translate-x-1/2 -translate-y-1/2" />
      </div>

      <div className="relative max-w-4xl mx-auto px-4 py-16 md:py-24 text-center">
        {/* Badge */}
        <div className="inline-flex items-center gap-2 bg-white/20 backdrop-blur-sm rounded-full px-4 py-1.5 text-sm font-medium mb-6">
          <span>🇩🇿</span>
          <span>La plateforme algérienne d&apos;événements</span>
        </div>

        {/* Headline */}
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold leading-tight mb-4">
          {t('heroTitle')}
        </h1>
        <p className="text-lg text-white/80 mb-8 max-w-2xl mx-auto">
          {t('heroSubtitle')}
        </p>

        {/* Search bar */}
        <div className="bg-white rounded-2xl p-2 shadow-2xl flex flex-col sm:flex-row gap-2 max-w-2xl mx-auto">
          <div className="flex-1 flex items-center gap-2 px-3">
            <Search className="w-5 h-5 text-gray-400 flex-shrink-0" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSearch()}
              placeholder={t('searchPlaceholder')}
              className="flex-1 text-gray-900 placeholder:text-gray-400 text-sm focus:outline-none py-2"
            />
          </div>
          <div className="flex items-center gap-2 px-3 border-t sm:border-t-0 sm:border-l border-gray-100 pt-2 sm:pt-0">
            <MapPin className="w-4 h-4 text-gray-400 flex-shrink-0" />
            <select
              value={wilaya}
              onChange={e => setWilaya(e.target.value)}
              className="text-gray-700 text-sm focus:outline-none bg-transparent py-2 pr-2"
            >
              <option value="">Toutes les wilayas</option>
              {WILAYAS.map(w => (
                <option key={w.id} value={w.id}>{w.name_fr}</option>
              ))}
            </select>
          </div>
          <Button onClick={handleSearch} className="rounded-xl">
            {t('discover')}
          </Button>
        </div>

        {/* Quick stats */}
        <div className="flex items-center justify-center gap-8 mt-10 text-white/80 text-sm">
          <div className="text-center">
            <div className="text-2xl font-bold text-white">500+</div>
            <div>Événements</div>
          </div>
          <div className="w-px h-10 bg-white/30" />
          <div className="text-center">
            <div className="text-2xl font-bold text-white">58</div>
            <div>Wilayas</div>
          </div>
          <div className="w-px h-10 bg-white/30" />
          <div className="text-center">
            <div className="text-2xl font-bold text-white">10k+</div>
            <div>Participants</div>
          </div>
        </div>
      </div>

      {/* Wave */}
      <div className="absolute bottom-0 left-0 right-0">
        <svg viewBox="0 0 1440 48" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M0 48L1440 48L1440 28C1440 28 1080 0 720 0C360 0 0 28 0 28L0 48Z" fill="rgb(249 250 251)" />
        </svg>
      </div>
    </section>
  )
}
