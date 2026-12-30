import { createSupabaseClient } from '@/lib/supabase'
import { getPublicProfiles } from '@/lib/public-profiles'

export async function blockMember(userId: string, memberId: string) {
  const { error } = await createSupabaseClient().from('user_blocks').insert({ blocker_id: userId, blocked_id: memberId })
  // Already blocked, for example from another device.
  if (error && error.code !== '23505') throw error
}

export async function unblockMember(userId: string, memberId: string) {
  const { error } = await createSupabaseClient().from('user_blocks').delete().eq('blocker_id', userId).eq('blocked_id', memberId)
  if (error) throw error
}

export async function getBlockedMembers(userId: string): Promise<{ id: string; name: string }[]> {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase.from('user_blocks').select('blocked_id').eq('blocker_id', userId).order('created_at', { ascending: false })
  if (error) throw error
  const profiles = await getPublicProfiles(supabase, data.map(row => row.blocked_id))
  return data.map(row => ({ id: row.blocked_id, name: profiles.get(row.blocked_id)?.full_name ?? 'Membre' }))
}

/** The excerpt travels with the report: moderators cannot open private conversations. */
export async function reportMessage(userId: string, message: { memberId: string; messageId: string; excerpt: string }, reason: string) {
  const { error } = await createSupabaseClient().from('reports').insert({
    reporter_id: userId, user_id: message.memberId, message_id: message.messageId, reason,
    description: `Message signalé : « ${message.excerpt.slice(0, 1000)} »`, status: 'pending',
  })
  if (error) throw error
}
