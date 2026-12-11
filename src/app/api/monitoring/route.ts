import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import { monitoringPage } from '@/lib/release-features'

export async function POST(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return NextResponse.json({}, { status: 403 })
  if (Number(request.headers.get('content-length') ?? 0) > 1024) return NextResponse.json({}, { status: 413 })
  try {
    const reader = request.body?.getReader()
    if (!reader) return NextResponse.json({}, { status: 400 })
    const decoder = new TextDecoder()
    let text = ''
    let bytes = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.length
      if (bytes > 1024) { await reader.cancel(); return NextResponse.json({}, { status: 413 }) }
      text += decoder.decode(value, { stream: true })
    }
    text += decoder.decode()
    const body = JSON.parse(text)
    if (!['render_error','chunk_error','unhandled_error','unhandled_rejection'].includes(body.code) || typeof body.page !== 'string') return NextResponse.json({}, { status: 400 })
    const supabase = await createServerSupabaseClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({}, { status: 401 })
    const { error } = await supabase.rpc('record_runtime_error',{code:body.code,page_path:monitoringPage(body.page)})
    return NextResponse.json({}, { status: error ? 400 : 202 })
  } catch { return NextResponse.json({}, { status: 400 }) }
}
