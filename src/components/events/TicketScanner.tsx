'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { createSupabaseClient } from '@/lib/supabase'
import { errorMessage } from '@/lib/error-message'
import { checkInErrorMessage } from '@/lib/check-in'
import { parseTicket } from '@/lib/release-features'
import type { IScannerControls } from '@zxing/browser'

export function TicketScanner({ events }: { events: { id: string; title: string }[] }) {
  const [eventId, setEventId] = useState(events[0]?.id ?? '')
  const [code, setCode] = useState('')
  const [camera, setCamera] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState('')
  const videoRef = useRef<HTMLVideoElement>(null)
  const controls = useRef<IScannerControls | null>(null)
  useEffect(() => {
    if (!camera) return
    let active = true
    void (async () => {
      try {
        const { BrowserQRCodeReader } = await import('@zxing/browser')
        const reader = new BrowserQRCodeReader()
        const stream = await reader.decodeFromVideoDevice(undefined, videoRef.current!, (value, _error, control) => {
          if (value && active) { setCode(value.getText()); setCamera(false); control.stop() }
        })
        if (!active) stream.stop()
        else controls.current = stream
      } catch { if (active) { setError('Caméra indisponible. Autorisez son accès ou saisissez le code du billet.'); setCamera(false) } }
    })()
    return () => { active = false; controls.current?.stop(); controls.current = null }
  }, [camera])
  async function validate() {
    if (busy) return
    setError(''); setResult(''); setBusy(true)
    try {
      const token = parseTicket(code, eventId)
      const { data, error } = await createSupabaseClient().rpc('check_in_ticket', { target_event: eventId, token })
      if (error) { setError(checkInErrorMessage(error)); return }
      setResult(`${data.full_name} : ${data.already_checked_in ? 'billet déjà utilisé, présence déjà enregistrée' : 'présence enregistrée'}`)
      setCode('')
    } catch (error) { setError(errorMessage(error)) }
    finally { setBusy(false) }
  }
  return <section className="max-w-2xl space-y-5 rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-5 sm:p-6"><label className="block text-sm font-semibold">Sortie<select value={eventId} disabled={busy || camera} onChange={e => { setEventId(e.target.value); setCode(''); setResult(''); setError('') }} className="form-input-base mt-2">{events.map(event => <option key={event.id} value={event.id}>{event.title}</option>)}</select></label>{!events.length && <p>Aucune sortie publiée à contrôler.</p>}<p className="text-sm text-[var(--ink-700)]">Le contrôle ouvre 12 heures avant le début. Seuls les billets approuvés et, pour une sortie payante, les paiements confirmés sont acceptés.</p>{camera && <video ref={videoRef} muted playsInline className="aspect-video w-full rounded-[var(--radius-xl)] bg-black" />}<Button variant="outline" disabled={!eventId || busy} onClick={() => { setError(''); setCamera(value => !value) }}>{camera ? 'Arrêter la caméra' : 'Scanner avec la caméra'}</Button><Input label="Code du billet" value={code} onChange={e => setCode(e.target.value)} autoComplete="off" placeholder="Scannez ou collez le code" /><Button disabled={!eventId || !code.trim()} loading={busy} onClick={validate}>Valider le billet</Button>{error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}{result && <p role="status" className="rounded-[var(--radius-xl)] bg-[var(--success-soft)] p-4 font-semibold text-[var(--success)]">{result}</p>}</section>
}
