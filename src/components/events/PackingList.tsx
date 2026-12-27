'use client'

import { useMemo, useSyncExternalStore } from 'react'
import { Backpack, Check } from 'lucide-react'
import { packingItems } from '@/lib/packing'
import { cn } from '@/lib/utils'

const storageKey = (eventId: string) => `eventdz-packing:${eventId}`

const CHANGED = 'eventdz-packing-change'
const subscribe = (notify: () => void) => {
  window.addEventListener('storage', notify)
  window.addEventListener(CHANGED, notify)
  return () => { window.removeEventListener('storage', notify); window.removeEventListener(CHANGED, notify) }
}
const readRaw = (eventId: string) => { try { return localStorage.getItem(storageKey(eventId)) ?? '[]' } catch { return '[]' } }
const parse = (raw: string): string[] => { try { const value = JSON.parse(raw); return Array.isArray(value) ? value.filter(v => typeof v === 'string') : [] } catch { return [] } }

/** The organizer's list as a checklist members tick off while packing (kept on this device). */
export function PackingList({ eventId, text }: { eventId: string; text: string }) {
  const items = packingItems(text)
  const raw = useSyncExternalStore(subscribe, () => readRaw(eventId), () => '[]')
  const packed = useMemo(() => parse(raw), [raw])
  if (!items.length) return null
  const done = items.filter(item => packed.includes(item)).length
  const toggle = (item: string) => {
    const next = packed.includes(item) ? packed.filter(p => p !== item) : [...packed, item]
    try { localStorage.setItem(storageKey(eventId), JSON.stringify(next)) } catch { /* private mode */ }
    window.dispatchEvent(new Event(CHANGED))
  }
  return <div className="rounded-[var(--radius-xl)] border border-[var(--line)] bg-[var(--bg-panel)] p-4">
    <div className="mb-3 flex items-center justify-between gap-3">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-950)]"><Backpack className="h-4 w-4 text-[var(--ink-500)]" aria-hidden="true" /> Quoi apporter</h3>
      <span className="text-xs tabular-nums text-[var(--ink-500)]" aria-live="polite">{done === items.length ? 'Sac prêt' : `${done} / ${items.length} prêts`}</span>
    </div>
    <ul className="space-y-1">
      {items.map(item => {
        const checked = packed.includes(item)
        return <li key={item}>
          <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2 transition-colors hover:bg-white">
            <input type="checkbox" className="peer sr-only" checked={checked} onChange={() => toggle(item)} />
            <span aria-hidden="true" className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--brand-glow)]',
              checked ? 'border-[var(--ink-950)] bg-[var(--ink-950)] text-white' : 'border-[var(--line-strong)] bg-white')}>
              {checked && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
            </span>
            <span className={cn('text-sm', checked ? 'text-[var(--ink-500)] line-through' : 'text-[var(--ink-800)]')}>{item}</span>
          </label>
        </li>
      })}
    </ul>
  </div>
}
