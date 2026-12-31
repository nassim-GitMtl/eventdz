import { MetadataRoute } from 'next'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

// Rebuilt at most once an hour, so new outings reach Google without a deploy.
export const revalidate = 3600

const MAX_EVENTS = 5000

// Outings anyone can open (RLS: published and public), newest first.
async function eventEntries(baseUrl: string): Promise<MetadataRoute.Sitemap> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return []
  try {
    const supabase = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data, error } = await supabase
      .from('events')
      .select('id, updated_at, end_date')
      .eq('status', 'published')
      .eq('is_public', true)
      .order('start_date', { ascending: false })
      .limit(MAX_EVENTS)
    if (error || !data) return []
    const now = Date.now()
    return data.map(event => ({
      url: `${baseUrl}/events/${event.id}`,
      lastModified: new Date(event.updated_at),
      changeFrequency: Date.parse(event.end_date) < now ? 'monthly' as const : 'daily' as const,
      priority: Date.parse(event.end_date) < now ? 0.4 : 0.8,
    }))
  } catch {
    return []
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://eventdz.amplify.app'
  const now = new Date()

  return [
    { url: baseUrl, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${baseUrl}/explore`, lastModified: now, changeFrequency: 'hourly', priority: 0.9 },
    ...await eventEntries(baseUrl),
    { url: `${baseUrl}/terms`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/privacy`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/supprimer-mon-compte`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/safety`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/contact`, lastModified: now, changeFrequency: 'yearly', priority: 0.4 },
  ]
}
