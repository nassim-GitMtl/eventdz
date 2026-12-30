'use client'

import { useState } from 'react'
import { ClipboardCheck } from 'lucide-react'
import { createSupabaseClient } from '@/lib/supabase'
import type { Database } from '@/types/database'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'

type Checklist = Database['public']['Functions']['roll_call']['Returns']

export function RollCall({ eventId }: { eventId: string }) {
  const [open, setOpen] = useState(false)
  const [list, setList] = useState<Checklist | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [missingOnly, setMissingOnly] = useState(false)
  const present = new Set(list?.present)
  const people = list?.people ?? []
  const missing = people.filter(p => !present.has(p.id))

  async function sync(action: 'read' | 'reset' | 'toggle', id?: string) {
    if (busy) return
    setBusy(true)
    setFailed(false)
    try {
      const { data, error } = await createSupabaseClient().rpc('roll_call', {
        target_event: eventId,
        ...(action !== 'read' && list ? { expected: list.revision } : {}),
        ...(id ? { person: id, mark: !present.has(id) } : {}),
      })
      if (error || !data) throw error
      setList(data)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mb-5">
      <Button variant="outline" fullWidth disabled={busy} onClick={() => {
        setOpen(true)
        setList(null)
        setMissingOnly(false)
        void sync('read')
      }}>
        <ClipboardCheck size={18} /> Faire l’appel
      </Button>
      <Modal title="Appel du groupe" isOpen={open} onClose={() => setOpen(false)}>
        {failed && <p role="alert" className="mb-3 text-sm text-red-700">Appel non synchronisé. Actualisez pour vérifier les présences.</p>}
        <div className="flex items-center justify-between gap-2 text-sm">
          <button type="button" disabled={busy} onClick={() => void sync('read')}>{busy ? 'Synchronisation…' : 'Actualiser'}</button>
          <button type="button" className="py-3 font-semibold disabled:opacity-50" disabled={busy || failed || !people.length}
            onClick={() => {
              if (confirm('Décocher tout le groupe pour un nouvel appel ? Le décompte précédent sera effacé.')) {
                setMissingOnly(false)
                void sync('reset')
              }
            }}>Nouvel appel</button>
        </div>
        {list && !failed && (people.length === 0
          ? <p className="text-sm">Aucune inscription acceptée.</p>
          : <>
            <div className="rounded-xl bg-slate-50 p-4">
              <p aria-live="polite" className="font-semibold tabular-nums">
                {people.length - missing.length} / {people.length} présents · {missing.length ? `${missing.length} à vérifier` : 'Groupe au complet'}
              </p>
              <label className="mt-2 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={missingOnly} onChange={e => setMissingOnly(e.target.checked)} />
                Seulement les personnes à vérifier
              </label>
            </div>
            <div className="max-h-[48dvh] divide-y divide-slate-100 overflow-y-auto">
              {(missingOnly ? missing : people).map(p => (
                <label key={p.id} className="flex min-h-14 cursor-pointer items-center gap-3 px-2 py-3">
                  <input type="checkbox" className="h-6 w-6 shrink-0 accent-emerald-700" disabled={busy}
                    checked={present.has(p.id)} onChange={() => void sync('toggle', p.id)} />
                  <span className="min-w-0 break-words text-sm font-semibold">{p.name}
                    {p.withName && <span className="block text-xs font-normal text-slate-600">Avec {p.withName}</span>}
                  </span>
                </label>
              ))}
            </div>
          </>)}
      </Modal>
    </div>
  )
}
