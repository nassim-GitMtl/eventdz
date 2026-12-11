import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import { EventDetailClient } from './EventDetailClient'
import { getPublicProfiles } from '@/lib/public-profiles'
import type { Event } from '@/types'

interface Props {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  try {
    const supabase = await createServerSupabaseClient()
    const { data } = await supabase
      .from('events')
      .select('title, description')
      .eq('id', id)
      .single()
    if (!data) return {}
    return {
      title: `${data.title} — Event DZ`,
      description: data.description?.slice(0, 160),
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
  return <EventDetailClient event={{ ...event, organizer: profiles.get(event.organizer_id) } as unknown as Event} />
}
