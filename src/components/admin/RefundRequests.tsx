'use client'

import { useEffect, useState } from 'react'
import { createSupabaseClient } from '@/lib/supabase'
import { errorMessage } from '@/lib/error-message'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Input'
import type { RefundRequest } from '@/types/database'

export function RefundRequests() {
  const [rows, setRows] = useState<RefundRequest[]>([])
  const [revision, setRevision] = useState(0)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [notes, setNotes] = useState<Record<string,string>>({})
  useEffect(() => {
    let active = true
    setLoading(true)
    void createSupabaseClient().from('refund_requests').select('*').eq('status','pending').order('created_at').then(({ data,error }) => {
      if (active) { setRows(data ?? []); setError(error ? errorMessage(error) : ''); setLoading(false) }
    })
    return () => { active = false }
  }, [revision])
  async function resolve(row: RefundRequest) {
    setBusy(true); setError('')
    try {
      const { error } = await createSupabaseClient().rpc('resolve_refund_request', { target_request: row.id, resolution: notes[row.id] ?? '' })
      if (error) throw error
      setRevision(value => value+1)
    } catch(error) { setError(errorMessage(error)) }
    finally { setBusy(false) }
  }
  return <section className="my-6 space-y-4 rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-5"><div className="flex items-center justify-between gap-3"><h2 className="font-display text-xl">Demandes de remboursement</h2><Button variant="ghost" size="sm" disabled={loading || busy} onClick={() => setRevision(value=>value+1)}>Actualiser</Button></div><p className="text-sm text-[var(--ink-700)]">Contactez le participant et appliquez les conditions de la sortie. Indiquez la décision et les références d’un éventuel remboursement externe. Clore une demande ne réalise aucun virement.</p>{error && <p role="alert">{error}</p>}{loading ? <p role="status">Chargement…</p> : !rows.length ? <p className="text-sm">Aucune demande en attente.</p> : rows.map(row=><article key={row.id} className="space-y-3 border-t border-[var(--line)] pt-4"><p className="text-xs text-[var(--ink-700)]">Inscription : {row.participant_id}</p><Textarea label="Décision et détails à transmettre au participant" value={notes[row.id] ?? ''} maxLength={1000} onChange={e=>setNotes(current=>({...current,[row.id]:e.target.value}))} /><Button size="sm" disabled={busy || (notes[row.id]?.trim().length ?? 0)<5} onClick={()=>resolve(row)}>Enregistrer la réponse et clore</Button></article>)}</section>
}
