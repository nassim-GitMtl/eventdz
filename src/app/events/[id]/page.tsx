import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import { EventDetailClient } from './EventDetailClient'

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
      agenda:event_agenda_items(*),
      organizer:profiles!organizer_id(
        id, full_name, username, avatar_url, bio, is_verified, role,
        organizer_profile:organizer_profiles(*)
      )
    `)
    .eq('id', id)
    .single()

  if (!event) notFound()

  return <EventDetailClient event={event as never} />
}
