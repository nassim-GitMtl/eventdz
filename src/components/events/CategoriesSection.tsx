'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { useLocale } from '@/hooks/useLocale'
import { CATEGORIES } from '@/data/categories'
import type { Locale } from '@/lib/i18n'
import { CategoryIcon } from './CategoryIcon'

export function CategoriesSection() {
  const { t, locale } = useLocale()

  const getCategoryName = (cat: typeof CATEGORIES[0]) => {
    const map: Record<Locale, keyof typeof cat> = { fr: 'name_fr', ar: 'name_ar', en: 'name_en' }
    return cat[map[locale]] as string
  }

  return (
    <section className="px-4 pb-8 sm:px-6 md:px-10">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h2 className="section-title">{t('popularCategories')}</h2>
        </div>
        <Link
          href="/explore"
          className="flex flex-shrink-0 items-center gap-1.5 rounded-full border border-[var(--line-strong)] bg-white/70 px-4 py-2 text-[0.8125rem] font-semibold text-[var(--ink-800)] transition-colors duration-200 hover:border-[var(--brand)] hover:bg-white hover:text-[var(--brand-dark)]"
        >
          {t('seeAll')}
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.2} />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:grid-cols-8">
        {CATEGORIES.slice(0, 8).map(cat => (
          <Link
            key={cat.id}
            href={`/explore?category=${cat.id}`}
            className="group flex min-h-24 flex-col items-center justify-center gap-3 rounded-xl border border-[var(--line)] bg-white px-3 py-4 text-center transition-colors hover:border-[var(--brand-dark)]"
          >
            <div
              className="flex h-8 w-8 items-center justify-center text-[var(--ink-700)]"
            >
              <CategoryIcon slug={cat.slug} />
            </div>
            <span className="text-[0.75rem] font-semibold leading-tight text-[var(--ink-800)]">
              {getCategoryName(cat)}
            </span>
          </Link>
        ))}

      </div>
    </section>
  )
}
