'use client'

import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react'
import { t as translate, getDir, type Locale, type TranslationKey } from '@/lib/i18n'

interface LocaleContextValue {
  locale: Locale
  setLocale: (l: Locale) => void
  t: (key: TranslationKey) => string
  dir: 'ltr' | 'rtl'
  isRTL: boolean
}

const LocaleContext = createContext<LocaleContextValue | null>(null)

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('fr')

  useEffect(() => {
    let saved: Locale | null = null
    try { saved = localStorage.getItem('locale') as Locale | null } catch { /* Storage can be unavailable in private browsing. */ }
    if (saved && ['fr', 'ar', 'en'].includes(saved)) {
      setLocaleState(saved)
      document.documentElement.lang = saved
      document.documentElement.dir = getDir(saved)
    }
  }, [])

  const setLocale = useCallback((newLocale: Locale) => {
    setLocaleState(newLocale)
    try { localStorage.setItem('locale', newLocale) } catch { /* Keep the locale usable without persistent storage. */ }
    document.documentElement.lang = newLocale
    document.documentElement.dir = getDir(newLocale)
  }, [])

  const t = useCallback((key: TranslationKey) => translate(key, locale), [locale])

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t, dir: getDir(locale), isRTL: locale === 'ar' }}>
      {children}
    </LocaleContext.Provider>
  )
}

export function useLocale() {
  const ctx = useContext(LocaleContext)
  if (!ctx) throw new Error('useLocale must be used inside LocaleProvider')
  return ctx
}
