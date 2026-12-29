import { requireOrganizer } from '@/lib/auth'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import { TicketScanner } from '@/components/events/TicketScanner'

export default async function CheckInPage() {
  const profile = await requireOrganizer()
  const supabase = await createServerSupabaseClient()
  let query = supabase.from('events').select('id,title').eq('status','published').gte('end_date',new Date().toISOString()).order('start_date')
  if (profile.role !== 'admin') query = query.eq('organizer_id',profile.user_id)
  const { data, error } = await query
  if (error) throw error
  return <div className="app-page pt-2"><h1 className="section-title-lg mb-6">Contrôle des billets</h1><TicketScanner events={data ?? []} /></div>
}
