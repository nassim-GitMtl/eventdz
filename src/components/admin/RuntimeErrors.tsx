'use client'

import { useEffect, useState } from 'react'
import { createSupabaseClient } from '@/lib/supabase'
import { Button } from '@/components/ui/Button'
import type { RuntimeError } from '@/types/database'

export function RuntimeErrors() {
  const [rows, setRows] = useState<RuntimeError[]>([])
  const [revision,setRevision] = useState(0)
  const [error,setError] = useState('')
  useEffect(()=>{
    let active=true
    void createSupabaseClient().from('runtime_errors').select('*').order('last_seen',{ascending:false}).limit(100).then(({data,error})=>{
      if(active){setRows(data??[]);setError(error?'Impossible de charger le suivi technique.':'')}
    })
    return ()=>{active=false}
  },[revision])
  return <section className="mb-6 space-y-4 rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-5"><div className="flex items-center justify-between"><h2 className="font-display text-xl">Erreurs de production</h2><Button variant="outline" size="sm" onClick={()=>setRevision(value=>value+1)}>Actualiser</Button></div><p className="text-sm text-[var(--ink-700)]">Catégories techniques et routes anonymisées, conservées 30 jours. Aucun texte de message, mot de passe, URL privée ou contenu de formulaire n’est collecté.</p>{error&&<p role="alert">{error}</p>}{!rows.length&&!error&&<p className="text-sm">Aucune erreur enregistrée.</p>}<div className="overflow-x-auto"><table className="w-full text-start text-sm"><thead><tr className="border-b border-[var(--line)] text-[var(--ink-700)]"><th className="p-3 text-start">Catégorie</th><th className="p-3 text-start">Page</th><th className="p-3 text-start">Occurrences</th><th className="p-3 text-start">Dernier signalement</th></tr></thead><tbody>{rows.map(row=><tr key={row.id} className="border-b border-[var(--line)]"><td className="p-3">{row.error_code}</td><td className="p-3">{row.page}</td><td className="p-3 tabular-nums">{row.occurrences}</td><td className="p-3">{new Date(row.last_seen).toLocaleString('fr-FR',{timeZone:'Africa/Algiers'})}</td></tr>)}</tbody></table></div></section>
}
