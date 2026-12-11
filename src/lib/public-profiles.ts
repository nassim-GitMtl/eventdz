import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import type { PublicProfile } from '@/types'

export async function getPublicProfiles(client: SupabaseClient<Database>, userIds: string[]) {
  const ids = [...new Set(userIds)]
  if (!ids.length) return new Map<string, PublicProfile>()
  const [profiles, organizers] = await Promise.all([
    client.from('public_profiles').select('*').in('user_id', ids),
    client.from('public_organizer_profiles').select('*').in('user_id', ids),
  ])
  if (profiles.error) throw profiles.error
  if (organizers.error) throw organizers.error
  const organizerById = new Map(organizers.data.map(profile => [profile.user_id, profile]))
  return new Map(profiles.data.map(profile => [profile.user_id, {
    ...profile,
    organizer_profile: organizerById.get(profile.user_id),
  } as PublicProfile]))
}
