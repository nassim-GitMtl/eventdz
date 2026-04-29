'use client'

import { useState, useEffect, useCallback } from 'react'
import type { Locale } from '@/lib/i18n'
import { t as translate, getDir } from '@/lib/i18n'
import type { TranslationKey } from '@/lib/i18n'

export function useLocale() {
  const [locale, setLocaleState] = useState<Locale>('fr')

  useEffect(() => {
    const saved = localStorage.getItem('locale') as Locale | null
    if (saved && ['fr', 'ar', 'en'].includes(saved)) {
      setLocaleState(saved)
      document.documentElement.lang = saved
      document.documentElement.dir = getDir(saved)
    }
  }, [])

  const setLocale = useCallback((newLocale: Locale) => {
    setLocaleState(newLocale)
    localStorage.setItem('locale', newLocale)
    document.documentElement.lang = newLocale
    document.documentElement.dir = getDir(newLocale)
  }, [])

  const t = useCallback((key: TranslationKey) => translate(key, locale), [locale])

  return { locale, setLocale, t, dir: getDir(locale), isRTL: locale === 'ar' }
}
