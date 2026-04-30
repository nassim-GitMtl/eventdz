'use client'

import { useState, useEffect } from 'react'
import { MapPin, Calendar, Star } from 'lucide-react'
import { createSupabaseClient } from '@/lib/supabase'
import { Avatar } from '@/components/ui/Avatar'
import { Badge, VerifiedBadge } from '@/components/ui/Badge'
import { EventCard } from '@/components/events/EventCard'
import { formatDate } from '@/lib/utils'
import { useLocale } from '@/hooks/useLocale'
import type { Profile, Event } from '@/types'

interface Props { profile: Profile & { organizer_profile?: { average_rating: number; total_events: number; total_reviews: number }; wilaya?: { name_fr: string } } }

export function PublicProfileClient({ profile }: Props) {
  const { locale } = useLocale()
  const [events, setEvents] = useState<Event[]>([])
  const [supabase] = useState(() => createSupabaseClient())

  useEffect(() => {
    let isActive = true

    supabase
      .from('events')
      .select('*, category:event_categories(*), wilaya:wilayas(*), images:event_images(*)')
      .eq('organizer_id', profile.user_id)
      .eq('status', 'published')
      .limit(6)
      .then(({ data }) => {
        if (isActive) {
          setEvents((data as unknown as Event[] | null) ?? [])
        }
      })

    return () => {
      isActive = false
    }
  }, [profile.user_id, supabase])

  return (
    <div className="app-page">
      <div className="app-frame px-4 py-5 sm:px-5 md:px-6 md:py-6">
      {/* Header */}
      <div className="app-pane p-6 mb-6">
        <div className="flex items-start gap-4">
          <Avatar src={profile.avatar_url} name={profile.full_name} size="xl" />
          <div className="flex-1">
            <h1 className="text-xl font-bold text-gray-900">{profile.full_name}</h1>
            <p className="text-gray-500 text-sm">@{profile.username}</p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {profile.is_verified && <VerifiedBadge size="md" />}
              {profile.role === 'verified_organizer' && <Badge variant="success">🌟 Organisateur vérifié</Badge>}
              {profile.role === 'organizer' && <Badge variant="default">🎫 Organisateur</Badge>}
            </div>
            {profile.bio && <p className="text-gray-600 text-sm mt-3">{profile.bio}</p>}
            <div className="flex flex-wrap gap-4 mt-3 text-sm text-gray-500">
              {profile.wilaya && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{(profile.wilaya as unknown as { name_fr: string }).name_fr}</span>}
              <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />Depuis {formatDate(profile.created_at, locale, 'MMMM yyyy')}</span>
            </div>
          </div>
        </div>

        {profile.organizer_profile && (
          <div className="flex gap-6 mt-4 pt-4 border-t border-gray-100">
            <div className="text-center">
              <p className="text-xl font-bold text-gray-900">{profile.organizer_profile.total_events}</p>
              <p className="text-xs text-gray-500">Événements</p>
            </div>
            {profile.organizer_profile.average_rating > 0 && (
              <div className="text-center">
                <p className="text-xl font-bold text-gray-900 flex items-center gap-1">
                  <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                  {profile.organizer_profile.average_rating.toFixed(1)}
                </p>
                <p className="text-xs text-gray-500">{profile.organizer_profile.total_reviews} avis</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Events */}
      {events.length > 0 && (
        <div>
          <h2 className="mb-4 font-display text-[clamp(1.75rem,3vw,2.4rem)] leading-none text-[var(--ink-950)]">Événements organisés</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {events.map(event => <EventCard key={event.id} event={event} />)}
          </div>
        </div>
      )}
      </div>
    </div>
  )
}
