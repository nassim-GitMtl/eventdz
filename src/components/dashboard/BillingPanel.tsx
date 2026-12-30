'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/Button'
import { createSupabaseClient } from '@/lib/supabase'
import { offers, type Billing, type Product } from '@/lib/billing'
import type { Event } from '@/types'

const destination = process.env.NEXT_PUBLIC_EVENTDZ_BARIDIMOB
const card = 'rounded-2xl border border-[var(--line)] bg-white p-5 space-y-3'
const date = (value: string) => new Date(value).toLocaleDateString('fr-DZ')
const states = { pending: 'En vérification', approved: 'Validé', rejected: 'Refusé' }

export function BillingPanel({ admin = false, events = [] }: { admin?: boolean; events?: Event[] }) {
  const [data, setData] = useState<Billing>()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [selected, select] = useState<Product>()
  const [ref, setRef] = useState('')
  const [now] = useState(() => Date.now())

  useEffect(() => {
    let active = true
    createSupabaseClient().rpc('billing', { action: admin ? 'queue' : 'read' }).then(result => {
      if (!active) return
      if (result.data) setData(result.data)
      else setFailed(true)
    })
    return () => { active = false }
  }, [admin])

  async function run(action: string, target?: string) {
    setBusy(true)
    try {
      const { data, error } = await createSupabaseClient().rpc('billing', { action, target, item: selected, ref })
      if (error || !data) {
        toast.error(error?.code === '23505' ? 'Cette référence a déjà été validée.' : error?.message || 'Opération impossible')
        return
      }
      setData(data)
      select(undefined)
      setRef('')
      toast.success(action === 'buy' ? 'Référence envoyée pour vérification' : 'Mise à jour effectuée')
    } finally { setBusy(false) }
  }

  if (failed) return <p role="alert">Abonnements indisponibles. Rechargez la page pour réessayer.</p>
  if (!data) return <p>Chargement…</p>
  const orders = data.orders || []
  if (admin) return <div className="mt-4 space-y-4 text-sm">
    {!orders.length && <p>Aucun paiement en attente.</p>}
    {orders.map(o => <div key={o.id} className={card}>
      <strong>{o.full_name} · {offers[o.product].name} · {o.amount} DA</strong>
      <p className="break-all">{date(o.created_at)} · Référence BaridiMob {o.reference}</p>
      <div className="flex gap-2">
        <Button disabled={busy} onClick={() => confirm('Avez-vous vérifié le montant et la référence sur le relevé BaridiMob ?') && run('approve', o.id)}>Valider</Button>
        <Button disabled={busy} variant="outline" onClick={() => confirm('Refuser ce paiement ?') && run('reject', o.id)}>Refuser</Button>
      </div>
    </div>)}
  </div>

  const pending = orders.some(o => o.state === 'pending')
  const trial = !orders.some(o => o.product !== 'credit' && o.state === 'approved')
  const outings = events.filter(e => e.is_public && e.status === 'published' && Date.parse(e.end_date) > now)
  const choose = (key: Product, label: string) => <Button variant={selected === key ? 'primary' : 'outline'}
    disabled={busy || pending || !destination} onClick={() => { select(key); requestAnimationFrame(() => document.getElementById('checkout')?.scrollIntoView({ block: 'center' })) }}>{label}</Button>

  return <div className="space-y-6 text-sm">
    <section className="space-y-3 rounded-2xl bg-[var(--forest)] p-6 text-[var(--forest-ink)]">
      <h2 className="text-2xl font-bold">{offers[data.plan || 'free'].name}</h2>
      <p>{data.expires && <>Jusqu’au {date(data.expires)} · </>}{data.used} sortie(s) soumise(s) ce mois-ci · {data.included} crédit(s) inclus · {data.extra} acheté(s)</p>
      {trial && !pending && <Button disabled={busy} onClick={() => run('trial')}>Essayer Pro gratuitement pendant 30 jours</Button>}
    </section>
    <div className="grid gap-3 md:grid-cols-3">
      {(['free','pro','agency'] as const).map(key => <section key={key} className={card}>
        <h3 className="text-lg font-semibold">{offers[key].name}</h3>
        <p><strong className="text-2xl">{offers[key].price} DA</strong> / mois</p>
        <p>{key === 'free' ? '2 nouvelles sorties par mois' : 'Sorties illimitées'}</p>
        <p>{offers[key].credits} mise(s) à la une incluse(s)</p>
        {key !== 'free' && choose(key, data.plan === key ? 'Renouveler' : 'Choisir ' + offers[key].name)}
      </section>)}
    </div>
    <section className={card}>
      <h2 className="text-lg font-bold">À la une sur l’accueil</h2>
      <p>Un crédit met une sortie en avant pendant 7 jours maximum, jusqu’à sa fin. Les crédits inclus expirent avec le forfait et sont utilisés en premier.</p>
      {choose('credit', 'Acheter un crédit · 1 000 DA')}
      {!outings.length && <p>Publiez une sortie publique pour utiliser vos crédits.</p>}
      {outings.map(e => <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-3">
        <strong>{e.title}</strong>
        {data.active?.[e.id] ? 'À la une jusqu’au ' + date(data.active[e.id]) : e.is_featured ? 'À la une' :
          <Button disabled={busy || data.included + data.extra < 1} onClick={() => confirm('Utiliser un crédit pour « ' + e.title + ' » ?') && run('feature', e.id)}>Utiliser un crédit</Button>}
      </div>)}
    </section>
    {pending ? <p role="status">Votre paiement est en cours de vérification.</p> : !destination ?
      <p>Les achats BaridiMob ne sont pas encore disponibles.</p> : selected &&
      <form id="checkout" className={card} onSubmit={e => { e.preventDefault(); void run('buy') }}>
        <h2 className="text-lg font-bold">{offers[selected].name} · {offers[selected].price} DA</h2>
        <p className="break-words">Envoyez {offers[selected].price} DA via BaridiMob à {destination}, puis indiquez la référence du virement.</p>
        <p>Activation après vérification. Chaque mois acheté commence à la fin du forfait en cours, sans renouvellement automatique.</p>
        <label className="block">Référence du virement
          <input required pattern="[A-Za-z0-9_\-]{4,64}" value={ref} onChange={e => setRef(e.target.value)} className="mt-2 block w-full rounded-xl border p-3" />
        </label>
        <Button loading={busy}>Envoyer pour vérification</Button>
      </form>}
    {!!orders.length && <section className={card}>
      <h2 className="text-lg font-bold">Historique</h2>
      {orders.map(o => <p key={o.id}>{date(o.created_at)} · {offers[o.product].name} · {o.amount} DA · {states[o.state]}
        {o.starts_at && o.ends_at && <> · Du {date(o.starts_at)} au {date(o.ends_at)}</>}</p>)}
    </section>}
  </div>
}
