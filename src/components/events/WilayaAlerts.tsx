'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BellPlus, BellRing, MapPin, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '@/hooks/useAuth'
import { getWilayaAlerts, setWilayaAlert } from '@/services/events'
import { errorMessage } from '@/lib/error-message'
import { WILAYAS } from '@/data/wilayas'
import { cn } from '@/lib/utils'

const wilayaName = (id: number) => WILAYAS.find(w => w.id === id)?.name_fr ?? `Wilaya ${id}`

function useWilayaAlerts() {
  const { user } = useAuth()
  const userId = user?.id
  const [alerts, setAlerts] = useState<number[] | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!userId) return
    let active = true
    getWilayaAlerts(userId).then(list => { if (active) setAlerts(list) }, () => { if (active) setAlerts([]) })
    return () => { active = false }
  }, [userId])
  const toggle = async (wilayaId: number, on: boolean) => {
    if (!userId || busy || !alerts) return false
    const before = alerts
    setBusy(true)
    setAlerts(on ? [...alerts, wilayaId] : alerts.filter(id => id !== wilayaId))
    try {
      await setWilayaAlert(userId, wilayaId, on)
      toast.success(on ? `Vous serez prévenu des nouvelles sorties à ${wilayaName(wilayaId)}` : `Alerte ${wilayaName(wilayaId)} retirée`)
      return true
    } catch (error) {
      setAlerts(before)
      toast.error(errorMessage(error, 'Action impossible pour le moment.'))
      return false
    } finally { setBusy(false) }
  }
  return { userId, alerts: userId ? alerts : [], busy, toggle }
}

/** "Alert me" for the wilaya currently filtered on Explore. `large` matches the page buttons. */
export function WilayaAlertButton({ wilayaId, large = false, className }: { wilayaId: number; large?: boolean; className?: string }) {
  const router = useRouter()
  const { userId, alerts, busy, toggle } = useWilayaAlerts()
  const on = !!alerts?.includes(wilayaId)
  return <button type="button" aria-pressed={on} disabled={busy || (!!userId && !alerts)}
    aria-label={on ? `Alerte active pour ${wilayaName(wilayaId)} : ne plus être prévenu` : `Être prévenu des nouvelles sorties à ${wilayaName(wilayaId)}`}
    onClick={() => userId ? toggle(wilayaId, !on) : router.push(`/login?redirectTo=${encodeURIComponent(window.location.pathname + window.location.search)}`)}
    className={cn(className, 'inline-flex shrink-0 items-center justify-center whitespace-nowrap border font-semibold transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-dark)]',
      large ? 'min-h-10 gap-2 rounded-xl px-4 py-2.5 text-sm' : 'gap-1.5 rounded-full px-3 py-2 text-xs',
      on ? 'border-[var(--forest)] bg-[var(--forest)] text-[var(--forest-ink)]' : large ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--brand-ink)] hover:bg-[var(--brand-hover)]' : 'border-[var(--line-strong)] text-[var(--ink-800)] hover:bg-[var(--bg-muted)]')}>
    {on ? <BellRing className={large ? 'h-4 w-4' : 'h-3.5 w-3.5'} aria-hidden="true" /> : <BellPlus className={large ? 'h-4 w-4' : 'h-3.5 w-3.5'} aria-hidden="true" />}
    {on ? 'Alerte active' : large ? `M’alerter pour ${wilayaName(wilayaId)}` : 'M’alerter'}
  </button>
}

/** Settings: every wilaya the member follows, with add and remove. */
export function WilayaAlertsSettings({ homeWilayaId }: { homeWilayaId?: number | null }) {
  const { alerts, busy, toggle } = useWilayaAlerts()
  const [adding, setAdding] = useState('')
  if (!alerts) return <p role="status" className="text-sm text-[var(--ink-500)]">Chargement…</p>
  const available = WILAYAS.filter(w => !alerts.includes(w.id))
  const suggestHome = homeWilayaId && !alerts.includes(homeWilayaId)
  return <div className="space-y-3">
    {alerts.length > 0 ? <ul className="flex flex-wrap gap-2">
      {[...alerts].sort((a, b) => a - b).map(id => <li key={id}>
        <button type="button" disabled={busy} onClick={() => toggle(id, false)} aria-label={`Retirer l’alerte ${wilayaName(id)}`}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--line-strong)] bg-white ps-3 pe-2 text-sm text-[var(--ink-950)] transition-colors hover:bg-[var(--bg-muted)] disabled:opacity-60">
          <span className="font-mono text-xs tabular-nums text-[var(--ink-500)]">{String(id).padStart(2, '0')}</span>
          {wilayaName(id)}
          <X className="h-3.5 w-3.5 text-[var(--ink-500)]" aria-hidden="true" />
        </button>
      </li>)}
    </ul> : <p className="text-sm text-[var(--ink-700)]">Aucune wilaya choisie pour le moment.</p>}
    {suggestHome && <button type="button" disabled={busy} onClick={() => toggle(homeWilayaId, true)}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[var(--ink-950)] px-3.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--ink-800)] disabled:opacity-60">
      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />Ajouter {wilayaName(homeWilayaId)}, votre wilaya
    </button>}
    <label className="block">
      <span className="sr-only">Ajouter une wilaya</span>
      <select value={adding} disabled={busy} onChange={async event => {
        const id = Number(event.target.value)
        setAdding(event.target.value)
        if (id) await toggle(id, true)
        setAdding('')
      }} className="w-full rounded-[var(--radius-xl)] border border-[var(--line-strong)] bg-white px-4 py-3 text-sm text-[var(--ink-950)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-glow)]">
        <option value="">Ajouter une wilaya…</option>
        {available.map(w => <option key={w.id} value={w.id}>{w.code} · {w.name_fr}</option>)}
      </select>
    </label>
  </div>
}
