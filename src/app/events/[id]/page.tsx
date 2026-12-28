import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import { EventDetailClient } from './EventDetailClient'
import { getPublicProfiles } from '@/lib/public-profiles'
import { eventStructuredData, jsonLdScript } from '@/lib/event-structured-data'
import type { Event } from '@/types'

interface Props {
  params: Promise<{ id: string }>
}

// Rich link previews (WhatsApp, Facebook, Messenger…). Crawlers are anonymous,
// so RLS only ever exposes published public events here.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  try {
    const supabase = await createServerSupabaseClient()
    const { data } = await supabase
      .from('events')
      .select('title, description, start_date, pricing_type, price, wilaya:wilayas(name_fr), city:cities(name_fr), images:event_images(url, is_cover, order_index)')
      .eq('id', id)
      .single()
    if (!data) return {}
    const place = (data.city as { name_fr?: string } | null)?.name_fr ?? (data.wilaya as { name_fr?: string } | null)?.name_fr
    const when = new Date(data.start_date).toLocaleDateString('fr-FR', {
      timeZone: 'Africa/Algiers', weekday: 'long', day: 'numeric', month: 'long',
    })
    const price = data.pricing_type === 'free' ? 'Gratuit' : `${Number(data.price).toLocaleString('fr-FR')} DZD`
    const summary = [when, place, price].filter(Boolean).join(' · ')
    const description = `${summary}. ${(data.description ?? '').replace(/\s+/g, ' ').trim()}`.slice(0, 200)
    const images = [...((data.images ?? []) as { url: string; is_cover: boolean; order_index: number }[])]
      .sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || a.order_index - b.order_index)
    const cover = images[0]?.url
    const title = `${data.title} — Event DZ`
    return {
      title,
      description,
      alternates: { canonical: `/events/${id}` },
      openGraph: {
        type: 'website', title: data.title, description, url: `/events/${id}`, siteName: 'Event DZ', locale: 'fr_DZ',
        ...(cover ? { images: [{ url: cover, alt: data.title }] } : {}),
      },
      twitter: { card: cover ? 'summary_large_image' : 'summary', title: data.title, description, ...(cover ? { images: [cover] } : {}) },
    }
  } catch {
    return {}
  }
}

export default async function EventDetailPage({ params }: Props) {
  const { id } = await params
  const supabase = await createServerSupabaseClient()

  const { data: event } = await supabase
    .from('events')
    .select(`
      *,
      category:event_categories(*),
      wilaya:wilayas(*),
      city:cities(*),
      images:event_images(*),
      agenda:event_agenda_items(*, time:start_time)
    `)
    .eq('id', id)
    .single()

  if (!event) notFound()

  const profiles = await getPublicProfiles(supabase, [event.organizer_id])
  const fullEvent = { ...event, organizer: profiles.get(event.organizer_id) } as unknown as Event
  // Date, place and price for Google search results.
  const structured = eventStructuredData(fullEvent, process.env.NEXT_PUBLIC_APP_URL ?? 'https://eventdz.amplify.app')
  return (
    <>
      {structured && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(structured) }} />}
      <EventDetailClient event={fullEvent} />
    </>
  )
}
