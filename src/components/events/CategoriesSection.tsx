'use client'

import Link from 'next/link'
import { useLocale } from '@/hooks/useLocale'
import { CATEGORIES } from '@/data/categories'
import { cn } from '@/lib/utils'
import type { Locale } from '@/lib/i18n'

export function CategoriesSection() {
  const { t, locale } = useLocale()

  const getCategoryName = (cat: typeof CATEGORIES[0]) => {
    const map: Record<Locale, keyof typeof cat> = { fr: 'name_fr', ar: 'name_ar', en: 'name_en' }
    return cat[map[locale]] as string
  }

  return (
    <section className="px-4 py-10 max-w-7xl mx-auto">
      <h2 className="text-xl font-bold text-gray-900 mb-6">{t('popularCategories')}</h2>
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
        {CATEGORIES.map(cat => (
          <Link
            key={cat.id}
            href={`/explore?category=${cat.id}`}
            className="group flex flex-col items-center gap-2 p-3 bg-white rounded-2xl border border-gray-100 hover:border-orange-200 hover:shadow-md transition-all duration-200 text-center"
          >
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl group-hover:scale-110 transition-transform duration-200"
              style={{ backgroundColor: `${cat.color}20` }}
            >
              {cat.icon}
            </div>
            <span className="text-xs font-medium text-gray-700 leading-tight line-clamp-2">
              {getCategoryName(cat)}
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
