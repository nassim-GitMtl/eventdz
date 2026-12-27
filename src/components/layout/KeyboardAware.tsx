'use client'

import { useEffect } from 'react'

const TYPING = 'textarea, select, [contenteditable="true"], input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="range"]):not([type="file"]):not([type="color"])'

/**
 * On phones the on-screen keyboard can cover the field being typed in, and the
 * fixed bottom bars float over the form. While a field has focus we mark the
 * page (fixed bars hide via `html[data-keyboard]`) and keep the field centred
 * in what is still visible, also when the keyboard finishes opening.
 */
export function KeyboardAware() {
  useEffect(() => {
    if (!window.matchMedia('(pointer: coarse)').matches) return
    const root = document.documentElement
    const viewport = window.visualViewport
    const typing = () => document.activeElement instanceof HTMLElement && document.activeElement.matches(TYPING) ? document.activeElement : null
    let timer = 0
    const reveal = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        const field = typing()
        if (!field) return
        const rect = field.getBoundingClientRect()
        const visibleTop = viewport?.offsetTop ?? 0
        const visibleBottom = visibleTop + (viewport?.height ?? window.innerHeight)
        if (rect.top < visibleTop + 72 || rect.bottom > visibleBottom - 24) field.scrollIntoView({ block: 'center', behavior: 'smooth' })
      }, 250)
    }
    const onFocusIn = () => { if (typing()) { root.dataset.keyboard = ''; reveal() } }
    const onFocusOut = () => { window.setTimeout(() => { if (!typing()) delete root.dataset.keyboard }, 120) }
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    viewport?.addEventListener('resize', reveal)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
      viewport?.removeEventListener('resize', reveal)
      delete root.dataset.keyboard
    }
  }, [])
  return null
}
