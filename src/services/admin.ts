// Data calls for the admin screens. Row access is enforced by RLS (is_admin)
// and moderation by admin_review_event; these only fetch and shape.
import { createSupabaseClient } from '@/lib/supabase'
import { adminActionSentence, adminEventQuery, likePattern, type AdminEventFilter } from '@/lib/admin-labels'
import type { Event, Report } from '@/types'

export const ADMIN_PAGE_SIZE = 30

const ACTIVE_PARTICIPANT_STATUSES = ['pending', 'waitlisted', 'approved', 'payment_pending', 'paid', 'confirmed', 'checked_in'] as const

const EVENT_FIELDS = `*, category:event_categories(*), wilaya:wilayas(*), city:cities(*), images:event_images(*),
  agenda:event_agenda_items(*, time:start_time),
  organizer:profiles!organizer_id(id, user_id, full_name, username, avatar_url, is_verified, email)`

export type AdminReport = Report & { event_title?: string; member_name?: string; reporter_name?: string }
export type AdminActivityRow = { id: string; sentence: string; reason: string | null; created_at: string }

export async function reviewEvent(eventId: string, decision: 'publish' | 'reject' | 'cancel', reason = ''): Promise<string> {
  const { data, error } = await createSupabaseClient().rpc('admin_review_event', { target_event: eventId, decision, reason })
  if (error) throw error
  return data as string
}

export async function searchAdminEvents({ filter, query, page }: { filter: AdminEventFilter; query: string; page: number }) {
  const rules = adminEventQuery(filter)
  const now = new Date().toISOString()
  let request = createSupabaseClient().from('events').select(EVENT_FIELDS, { count: 'exact' })
  if (rules.statuses) request = request.in('status', rules.statuses as Event['status'][])
  if (rules.ends === 'future') request = request.gte('end_date', now)
  if (rules.ends === 'past') request = request.lt('end_date', now)
  const pattern = likePattern(query)
  if (pattern) request = request.ilike('title', pattern)
  const from = page * ADMIN_PAGE_SIZE
  const { data, error, count } = await request
    .order(rules.order.column, { ascending: rules.order.ascending })
    .range(from, from + ADMIN_PAGE_SIZE - 1)
  if (error) throw error
  return { events: (data ?? []) as unknown as Event[], total: count ?? 0 }
}

export async function getAdminEvent(eventId: string): Promise<Event> {
  const { data, error } = await createSupabaseClient().from('events').select(EVENT_FIELDS).eq('id', eventId).single()
  if (error) throw error
  return data as unknown as Event
}

export async function setReportStatus(reportId: string, status: 'resolved' | 'dismissed', adminId: string) {
  const { error } = await createSupabaseClient().from('reports')
    .update({ status, reviewed_by: adminId, reviewed_at: new Date().toISOString() })
    .eq('id', reportId).select('id').single()
  if (error) throw error
}

export async function countActiveParticipants(eventId: string): Promise<number> {
  const { count, error } = await createSupabaseClient().from('event_participants')
    .select('id', { count: 'exact', head: true })
    .eq('event_id', eventId).in('status', [...ACTIVE_PARTICIPANT_STATUSES])
  if (error) throw error
  return count ?? 0
}

async function namesFor(userIds: string[]): Promise<Map<string, string>> {
  const ids = [...new Set(userIds.filter(Boolean))]
  if (!ids.length) return new Map()
  const { data, error } = await createSupabaseClient().from('profiles').select('user_id, full_name, username').in('user_id', ids)
  if (error) throw error
  return new Map((data ?? []).map(row => [row.user_id, row.full_name || (row.username ? `@${row.username}` : 'Membre')]))
}

async function titlesFor(eventIds: string[]): Promise<Map<string, string>> {
  const ids = [...new Set(eventIds.filter(Boolean))]
  if (!ids.length) return new Map()
  const { data, error } = await createSupabaseClient().from('events').select('id, title').in('id', ids)
  if (error) throw error
  return new Map((data ?? []).map(row => [row.id, row.title]))
}

async function withTargets(reports: Report[]): Promise<AdminReport[]> {
  const [titles, names] = await Promise.all([
    titlesFor(reports.map(report => report.event_id ?? '')),
    namesFor(reports.flatMap(report => [report.user_id ?? '', report.reporter_id])),
  ])
  return reports.map(report => ({
    ...report,
    event_title: report.event_id ? titles.get(report.event_id) : undefined,
    member_name: report.user_id ? names.get(report.user_id) : undefined,
    reporter_name: names.get(report.reporter_id),
  }))
}

export async function getAdminReports(): Promise<AdminReport[]> {
  const { data, error } = await createSupabaseClient().from('reports').select('*')
    .in('status', ['pending', 'reviewed']).order('created_at', { ascending: true }).limit(100)
  if (error) throw error
  return withTargets((data ?? []) as Report[])
}

export async function getAdminQueue(): Promise<{ events: Event[]; organizerRequests: number; reports: AdminReport[] }> {
  const supabase = createSupabaseClient()
  const [events, requests, reports] = await Promise.all([
    supabase.from('events').select(EVENT_FIELDS).eq('status', 'pending_approval').order('created_at', { ascending: true }).limit(20),
    supabase.from('organizer_access_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('reports').select('*').eq('status', 'pending').order('created_at', { ascending: true }).limit(10),
  ])
  const failed = [events, requests, reports].find(result => result.error)
  if (failed?.error) throw failed.error
  return {
    events: (events.data ?? []) as unknown as Event[],
    organizerRequests: requests.count ?? 0,
    reports: await withTargets((reports.data ?? []) as Report[]),
  }
}

export async function getAdminActivity(): Promise<AdminActivityRow[]> {
  const { data, error } = await createSupabaseClient().from('admin_actions').select('*')
    .order('created_at', { ascending: false }).limit(100)
  if (error) throw error
  const rows = data ?? []
  const userTargets = rows.filter(row => row.target_type !== 'event').map(row => {
    const meta = (row.metadata ?? {}) as { user_id?: string }
    return row.target_type === 'organizer_access_request' ? meta.user_id ?? '' : row.target_id
  })
  const [names, titles] = await Promise.all([
    namesFor([...rows.map(row => row.admin_id), ...userTargets]),
    titlesFor(rows.filter(row => row.target_type === 'event').map(row => row.target_id)),
  ])
  return rows.map(row => {
    const meta = (row.metadata ?? {}) as { user_id?: string; title?: string }
    const target = row.target_type === 'event'
      ? titles.get(row.target_id) ?? meta.title ?? 'une sortie'
      : names.get(row.target_type === 'organizer_access_request' ? meta.user_id ?? '' : row.target_id) ?? 'un membre'
    return {
      id: row.id,
      sentence: adminActionSentence(row.action_type, names.get(row.admin_id) ?? 'Un administrateur', target),
      reason: row.reason ?? null,
      created_at: row.created_at ?? '',
    }
  })
}
