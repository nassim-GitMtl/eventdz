import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@/types/database'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

// Singleton browser client — prevents multiple instances fighting over the auth lock
let _client: ReturnType<typeof createBrowserClient<Database>> | null = null

export function createSupabaseClient() {
  if (!_client) {
    _client = createBrowserClient<Database>(supabaseUrl, supabaseAnonKey)
  }
  return _client
}

// For server-only helpers (createServerSupabaseClient, createAdminSupabaseClient)
// import from '@/lib/supabase-server' directly in server components / route handlers.

// Storage helpers
export function getStorageUrl(bucket: string, path: string): string {
  return `${supabaseUrl}/storage/v1/object/public/${bucket}/${path}`
}

export async function uploadFile(
  bucket: string,
  path: string,
  file: File
): Promise<string> {
  const supabase = createSupabaseClient()
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    upsert: bucket !== 'message-images',
    contentType: file.type,
  })
  if (error) throw error
  if (bucket === 'message-images') return path
  return getStorageUrl(bucket, path)
}

export async function getPrivateImageUrl(pathOrUrl: string) {
  const marker = '/storage/v1/object/public/message-images/'
  const path = pathOrUrl.includes(marker) ? decodeURIComponent(pathOrUrl.split(marker)[1]) : pathOrUrl
  if (!path || path.includes('..') || path.startsWith('http')) throw new Error('Invalid attachment path')
  const { data, error } = await createSupabaseClient().storage.from('message-images').createSignedUrl(path, 3600)
  if (error) throw error
  return data.signedUrl
}
