import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import * as webpush from 'web-push'
import { createAdminSupabaseClient } from '@/lib/supabase-server'
import { notificationLink } from '@/lib/notification-link'
import { isAllowedPushEndpoint } from '@/lib/release-features'

export const runtime = 'nodejs'
export const maxDuration = 60

export async function POST(request: Request) {
  const expected = process.env.CRON_SECRET
  const supplied = request.headers.get('authorization') ?? ''
  if (!expected || Buffer.byteLength(supplied) !== Buffer.byteLength(`Bearer ${expected}`) || !timingSafeEqual(Buffer.from(supplied), Buffer.from(`Bearer ${expected}`))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) return NextResponse.json({ error: 'Worker unavailable' }, { status: 503 })
  const supabase = createAdminSupabaseClient()
  try {
    const { error: reminderError } = await supabase.rpc('queue_event_reminders')
    if (reminderError) throw reminderError
    const { data: jobs, error } = await supabase.rpc('claim_push_jobs')
    if (error) throw error
    let completed = 0
    for (const job of jobs ?? []) {
      const { data: notification, error: notificationError } = await supabase.from('notifications').select('*').eq('id',job.notification_id).maybeSingle()
      const { data: pref, error: prefError } = await supabase.from('notification_preferences').select('*').eq('user_id',job.user_id).maybeSingle()
      const { data: account, error: accountError } = await supabase.from('profiles').select('is_banned').eq('user_id',job.user_id).maybeSingle()
      if (notificationError || prefError || accountError) continue
      const optionalDisabled = notification?.type === 'new_message' && !pref?.messages || notification?.type === 'event_reminder' && !pref?.reminders || notification?.type === 'organizer_announcement' && !pref?.announcements
      let muted = false
      if (notification?.type === 'new_message' && typeof notification.data?.chat_id === 'string') {
        const { data: member, error } = await supabase.from('chat_members').select('is_muted').eq('chat_id',notification.data.chat_id).eq('user_id',job.user_id).maybeSingle()
        if (error) continue
        muted = !member || member.is_muted
      }
      let failed = false
      if (notification && !notification.is_read && pref?.push_enabled && account && !account.is_banned && !optionalDisabled && !muted) {
        const { data: devices, error } = await supabase.from('push_subscriptions').select('*').eq('user_id',job.user_id)
        if (error) continue
        await Promise.all((devices ?? []).map(async device => {
          if (!isAllowedPushEndpoint(device.endpoint)) { failed = true; return }
          try {
            await webpush.sendNotification({ endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth_key } },
              JSON.stringify({ id: notification.id, url: notificationLink(notification.data) ?? '/notifications' }),
              { TTL: 3600, timeout: 5000, vapidDetails: { subject: process.env.VAPID_SUBJECT ?? 'https://eventdz-khaki.vercel.app/contact', publicKey: process.env.VAPID_PUBLIC_KEY!, privateKey: process.env.VAPID_PRIVATE_KEY! } })
          } catch (error) {
            const status = error && typeof error === 'object' && 'statusCode' in error ? error.statusCode : null
            if (status === 404 || status === 410) await supabase.from('push_subscriptions').delete().eq('id',device.id)
            else failed = true
          }
        }))
      }
      if (!failed) {
        const { error } = await supabase.from('push_jobs').update({ completed_at: new Date().toISOString() }).eq('id',job.id)
        if (!error) completed++
      } else if (job.attempts >= 5) await supabase.rpc('record_runtime_error',{code:'push_delivery_error',page_path:'/notifications'})
    }
    return NextResponse.json({ claimed: jobs?.length ?? 0, completed }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    console.error('EventDZ notification worker failed')
    return NextResponse.json({ error: 'Worker failed' }, { status: 500 })
  }
}
