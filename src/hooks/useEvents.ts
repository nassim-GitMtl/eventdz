'use client'

import { useState, useEffect, useCallback } from 'react'
import { getEvents, getFeaturedEvents } from '@/services/events'
import type { Event, FilterState } from '@/types'

export function useEvents(filters?: Partial<FilterState>, limit = 20) {
  const [events, setEvents] = useState<Event[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(true)
  const [offset, setOffset] = useState(0)

  const fetch = useCallback(async (reset = false) => {
    setLoading(true)
    setError(null)
    try {
      const off = reset ? 0 : offset
      const data = await getEvents(filters, limit, off)
      if (reset) {
        setEvents(data)
        setOffset(limit)
      } else {
        setEvents(prev => [...prev, ...data])
        setOffset(prev => prev + limit)
      }
      setHasMore(data.length === limit)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events')
    } finally {
      setLoading(false)
    }
  }, [filters, limit, offset])

  useEffect(() => {
    fetch(true)
  }, [JSON.stringify(filters)])

  return { events, loading, error, hasMore, loadMore: () => fetch(false), refresh: () => fetch(true) }
}

export function useFeaturedEvents(limit = 6) {
  const [events, setEvents] = useState<Event[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getFeaturedEvents(limit)
      .then(setEvents)
      .catch((err) => console.error('getFeaturedEvents error:', err?.message ?? err))
      .finally(() => setLoading(false))
  }, [limit])

  return { events, loading }
}
