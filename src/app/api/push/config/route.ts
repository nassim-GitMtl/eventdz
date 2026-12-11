import { NextResponse } from 'next/server'

export function GET() {
  const publicKey = process.env.VAPID_PUBLIC_KEY
  if (!publicKey || !process.env.VAPID_PRIVATE_KEY || !process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.CRON_SECRET) return NextResponse.json({ error: 'Push unavailable' }, { status: 503 })
  return NextResponse.json({ publicKey }, { headers: { 'Cache-Control': 'no-store' } })
}
