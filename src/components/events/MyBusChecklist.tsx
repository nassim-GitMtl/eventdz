'use client'

import { useEffect, useState } from 'react'
import { RollCall } from '@/components/dashboard/RollCall'
import { createSupabaseClient } from '@/lib/supabase'
import type { Event } from '@/types'

export function MyBusChecklist({ event, userId }: { event: Event; userId: string }) {
  const [bus, setBus] = useState<{ id: string; name: string } | null>(null)
  useEffect(() => {
    let active = true
    async function load() {
      const { data, error } = await createSupabaseClient().rpc('my_trip_bus', { target_event: event.id })
      if (active && !error) setBus(data)
    }
    void load()
    window.addEventListener('focus', load)
    window.addEventListener('online', load)
    return () => {
      active = false
      window.removeEventListener('focus', load)
      window.removeEventListener('online', load)
    }
  }, [event.id])
  if (!bus) return null
  return <div className="mt-4 text-start">
    <RollCall key={bus.id} event={event} delegate={{ ...bus, userId }} rows={[]} />
  </div>
}
