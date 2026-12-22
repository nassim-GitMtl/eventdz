'use client'

import { useState, useEffect, useRef } from 'react'
import { getEvents, getFeaturedEvents } from '@/services/events'
import type { Event, FilterState } from '@/types'

export function useEvents(filters?: Partial<FilterState>, limit = 20) {
  const { view, ...queryFilters } = filters ?? {}
  void view
  const queryKey = JSON.stringify(queryFilters)
  const requestId = useRef(0)
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState({ key: '', events: [] as Event[], hasMore: false })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    const id = ++requestId.current
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const events = await getEvents(JSON.parse(queryKey), limit, 0)
        if (requestId.current === id) setResult({ key: queryKey, events, hasMore: events.length === limit })
      } catch {
        if (requestId.current === id) setError('Impossible de charger les événements. Réessayez.')
      } finally {
        if (requestId.current === id) setLoading(false)
      }
    }
    void load()
    // Intentionally reads the live counter: bumping it invalidates this run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return () => { requestId.current++ }
  }, [queryKey, limit, revision])

  const loadMore = async () => {
    if (loading || !result.hasMore || result.key !== queryKey) return
    const id = ++requestId.current
    setLoading(true)
    setError(null)
    try {
      const events = await getEvents(JSON.parse(queryKey), limit, result.events.length)
      if (requestId.current === id) {
        setResult(previous => ({
          key: queryKey,
          events: [...previous.events, ...events.filter(event => !previous.events.some(item => item.id === event.id))],
          hasMore: events.length === limit,
        }))
      }
    } catch {
      if (requestId.current === id) setError('Impossible de charger les événements. Réessayez.')
    } finally {
      if (requestId.current === id) setLoading(false)
    }
  }

  return {
    events: result.key === queryKey ? result.events : [], loading, error,
    hasMore: result.key === queryKey && result.hasMore,
    loadMore, refresh: () => setRevision(value => value + 1),
  }
}

export function useFeaturedEvents(limit = 6) {
  const [events, setEvents] = useState<Event[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError(false)
      try {
        const events = await getFeaturedEvents(limit)
        if (active) setEvents(events)
      } catch {
        if (active) setError(true)
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [limit, revision])

  return { events, loading, error, refresh: () => setRevision(value => value + 1) }
}
