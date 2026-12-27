'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { createSupabaseClient } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/Button'
import { WilayaAlertsSettings } from '@/components/events/WilayaAlerts'
import { errorMessage } from '@/lib/error-message'
import toast from 'react-hot-toast'

export default function NotificationSettings() {
  const { user, profile } = useAuth()
  const userId = user?.id
  const [preferences, setPreferences] = useState({ messages: true, reminders: true, announcements: true, push_enabled: false })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [supported, setSupported] = useState(false)
  const [publicKey, setPublicKey] = useState('')
  const [deviceEnabled, setDeviceEnabled] = useState(false)

  useEffect(() => {
    let active = true
    setSupported('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)
    if (!userId) return
    void (async () => {
      try {
        const client = createSupabaseClient()
        const { data, error } = await client.from('notification_preferences').select('*').eq('user_id', userId).maybeSingle()
        if (error) throw error
        if (active && data) setPreferences(data)
        const response = await fetch('/api/push/config')
        if (response.ok) {
          const config = await response.json()
          if (active) setPublicKey(config.publicKey)
        }
        if ('serviceWorker' in navigator) {
          const registration = await navigator.serviceWorker.getRegistration('/')
          const subscription = await registration?.pushManager.getSubscription()
          if (subscription) {
            const { data } = await client.from('push_subscriptions').select('id').eq('endpoint', subscription.endpoint).eq('user_id', userId).maybeSingle()
            if (active) setDeviceEnabled(!!data)
          }
        }
      } catch (error) { if (active) setError(errorMessage(error)) }
      finally { if (active) setLoading(false) }
    })()
    return () => { active = false }
  }, [userId])

  async function save(enablePush = preferences.push_enabled) {
    const { error } = await createSupabaseClient().rpc('save_notification_preferences', {
      messages_enabled: preferences.messages, reminders_enabled: preferences.reminders,
      announcements_enabled: preferences.announcements, enable_push: enablePush,
    })
    if (error) throw error
    setPreferences(current => ({ ...current, push_enabled: enablePush }))
  }

  async function toggleDevice() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (deviceEnabled) {
        const registration = await navigator.serviceWorker.getRegistration('/')
        const subscription = await registration?.pushManager.getSubscription()
        if (subscription) {
          const { error } = await createSupabaseClient().from('push_subscriptions').delete().eq('endpoint', subscription.endpoint)
          if (error) throw error
          await subscription.unsubscribe()
        }
        setDeviceEnabled(false)
        toast.success('Notifications désactivées sur cet appareil')
      } else {
        if (!publicKey) throw new Error('Les notifications push ne sont pas encore configurées.')
        const permission = await Notification.requestPermission()
        if (permission !== 'granted') throw new Error('Autorisez les notifications dans les réglages de votre navigateur.')
        await navigator.serviceWorker.register('/sw.js')
        const registration = await navigator.serviceWorker.ready
        const decoded = atob(publicKey.replace(/-/g, '+').replace(/_/g, '/'))
        const key = Uint8Array.from(decoded, value => value.charCodeAt(0))
        const subscription = await registration.pushManager.getSubscription() ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
        const json = subscription.toJSON()
        const { error } = await createSupabaseClient().rpc('register_push_subscription', {
          push_endpoint: subscription.endpoint, public_key: json.keys?.p256dh ?? '', auth_secret: json.keys?.auth ?? '',
        })
        if (error) throw error
        await save(true)
        setDeviceEnabled(true)
        toast.success('Notifications activées sur cet appareil')
      }
    } catch (error) { setError(errorMessage(error)) }
    finally { setBusy(false) }
  }

  async function saveForm() {
    setBusy(true)
    setError('')
    try { await save(); toast.success('Préférences enregistrées') }
    catch (error) { setError(errorMessage(error)) }
    finally { setBusy(false) }
  }

  return <div className="app-page">
    <Link href="/notifications" className="text-sm text-[var(--brand-dark)]">Retour aux notifications</Link>
    <h1 className="section-title my-6">Mes préférences</h1>
    <section className="app-frame max-w-2xl space-y-6 p-6">
      {error && <p role="alert" className="text-sm text-[#a43226]">{error}</p>}
      {loading ? <p role="status">Chargement…</p> : <>
        {([
          { key: 'messages', title: 'Messages des conversations' },
          { key: 'reminders', title: 'Rappels avant une sortie' },
          { key: 'announcements', title: 'Annonces des organisateurs' },
        ] as const).map(item => <label key={item.key} className="flex items-center justify-between gap-4 border-b border-[var(--line)] pb-4 text-sm">
          <span>{item.title}</span><input type="checkbox" checked={preferences[item.key]} disabled={busy} onChange={event => setPreferences(current => ({ ...current, [item.key]: event.target.checked }))} />
        </label>)}
        <p className="text-xs leading-relaxed text-[var(--ink-700)]">Les confirmations, annulations, décisions et alertes administratives restent visibles dans votre boîte de notifications.</p>
        <Button loading={busy} onClick={saveForm}>Enregistrer</Button>
        <div className="space-y-3 border-t border-[var(--line)] pt-5">
          <h2 className="font-semibold">Nouvelles sorties par wilaya</h2>
          <p className="text-sm text-[var(--ink-700)]">Recevez une notification dès qu’une sortie est publiée dans les wilayas de votre choix.</p>
          <WilayaAlertsSettings homeWilayaId={profile?.wilaya_id} />
        </div>
        <div className="space-y-3 border-t border-[var(--line)] pt-5">
          <h2 className="font-semibold">Notifications sur cet appareil</h2>
          <p className="text-sm text-[var(--ink-700)]">Activation facultative. Sur iPhone, ajoutez d’abord le site à l’écran d’accueil. Le contenu des messages n’est pas affiché dans les notifications push.</p>
          <Button variant="outline" disabled={!supported || busy || (!publicKey && !deviceEnabled)} onClick={toggleDevice}>{deviceEnabled ? 'Désactiver sur cet appareil' : 'Activer sur cet appareil'}</Button>
          {!supported && <p className="text-sm">Ce navigateur ne propose pas les notifications push. Votre boîte de notifications reste disponible.</p>}
          {supported && !publicKey && <p className="text-sm">La livraison push n’est pas encore configurée. Les notifications dans l’application restent disponibles.</p>}
        </div>
      </>}
    </section>
  </div>
}
