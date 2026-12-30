import { NextResponse } from 'next/server'
import { createAdminSupabaseClient, createServerSupabaseClient } from '@/lib/supabase-server'

export const runtime = 'nodejs'

/** Deletes the signed-in member's account, then the files it left in storage. */
export async function POST(request: Request) {
  if (request.headers.get('sec-fetch-site') !== 'same-origin' && request.headers.get('origin') !== new URL(request.url).origin) {
    return NextResponse.json({}, { status: 403 })
  }
  // Without the storage key the files would stay behind, so nothing is deleted.
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ error: 'unavailable' }, { status: 503 })

  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({}, { status: 401 })

  const { data: files, error } = await supabase.rpc('delete_my_account')
  if (error) {
    const admin = error.message.includes('ACCOUNT_ADMIN')
    if (!admin) console.error('EventDZ account deletion failed', error.code)
    return NextResponse.json({ error: admin ? 'admin' : 'failed' }, { status: admin ? 409 : 500 })
  }

  const buckets = new Map<string, string[]>()
  for (const file of files ?? []) buckets.set(file.bucket, [...(buckets.get(file.bucket) ?? []), file.name])
  const storage = createAdminSupabaseClient().storage
  for (const [bucket, names] of buckets) {
    for (let start = 0; start < names.length; start += 100) {
      const { error: storageError } = await storage.from(bucket).remove(names.slice(start, start + 100))
      // The account is already gone: record the leftover for the operator, without its owner.
      if (storageError) console.error('EventDZ account files not removed', bucket, names.length)
    }
  }
  return NextResponse.json({ deleted: true }, { headers: { 'Cache-Control': 'no-store' } })
}
