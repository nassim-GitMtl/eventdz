'use client'

import Link from 'next/link'
import { useLocale } from '@/hooks/useLocale'
import { CATEGORIES } from '@/data/categories'
import type { Locale } from '@/lib/i18n'

export function CategoriesSection() {
  const { t, locale } = useLocale()

  const getCategoryName = (cat: typeof CATEGORIES[0]) => {
    const map: Record<Locale, keyof typeof cat> = { fr: 'name_fr', ar: 'name_ar', en: 'name_en' }
    return cat[map[locale]] as string
  }

  return (
    <section className="px-6 pb-8 md:px-10">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h2 className="font-display text-[2rem] leading-none text-[var(--ink-950)]">{t('popularCategories')}</h2>
        <Link href="/explore" className="text-sm font-semibold text-[var(--brand-dark)] transition-colors hover:text-[var(--brand)]">
          {t('seeAll')}
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
        {CATEGORIES.slice(0, 8).map(cat => (
          <Link
            key={cat.id}
            href={`/explore?category=${cat.id}`}
            className="flex min-h-[92px] flex-col items-center justify-center rounded-[18px] border border-[rgba(140,108,76,0.12)] bg-white/84 p-3 text-center shadow-[0_10px_24px_rgba(69,49,27,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-white"
          >
            <div
              className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl text-xl"
              style={{ backgroundColor: `${cat.color}16` }}
            >
              {cat.icon}
            </div>
            <span className="text-[12px] font-semibold text-[var(--ink-800)]">{getCategoryName(cat)}</span>
          </Link>
        ))}
        <Link
          href="/explore"
          className="flex min-h-[92px] items-center justify-center rounded-[18px] border border-[rgba(140,108,76,0.12)] bg-white/84 text-xl text-[var(--ink-500)] shadow-[0_10px_24px_rgba(69,49,27,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-white"
        >
          →
        </Link>
      </div>
    </section>
  )
}
