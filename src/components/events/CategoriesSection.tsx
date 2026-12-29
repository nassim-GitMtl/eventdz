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
    <section className="page-shell pb-14">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h2 className="section-title">{t('popularCategories')}</h2>
        </div>
        <Link
          href="/explore"
          className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[var(--ink-950)] hover:text-[var(--brand-dark)]"
        >
          {t('seeAll')}
          <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
        {CATEGORIES.slice(0, 8).map(cat => (
          <Link
            key={cat.id}
            href={`/explore?category=${cat.id}`}
            className="group flex min-h-28 flex-col items-center justify-center gap-3 rounded-[var(--radius-2xl)] bg-white px-3 py-5 text-center transition-colors hover:bg-[var(--brand-light)]"
          >
            <div
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--bg-muted)] text-[var(--ink-950)] transition-colors group-hover:bg-white group-hover:text-[var(--brand-dark)]"
            >
              <CategoryIcon slug={cat.slug} />
            </div>
            <span className="text-[0.8125rem] font-semibold leading-tight text-[var(--ink-950)]">
              {getCategoryName(cat)}
            </span>
          </Link>
        ))}

      </div>
    </section>
  )
}
