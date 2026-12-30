'use client'

import { useState } from 'react'
import { MapPin, Navigation, ExternalLink, Map as MapIcon } from 'lucide-react'
import { directionsUrl, locationQuery, mapEmbedUrl, safeMapsLink, type PlaceParts } from '@/lib/event-location'

/**
 * Meeting point with directions. The map itself loads only on request, so
 * visiting an event page does not contact Google or cost mobile data.
 */
export function EventMap(place: PlaceParts) {
  const [showMap, setShowMap] = useState(false)
  const query = locationQuery(place)
  if (!query) return null
  const organizerLink = safeMapsLink(place.mapsLink)
  const lines = [place.meetingPoint, place.address].map(line => line?.trim()).filter(Boolean)

  return <section aria-labelledby="meeting-point-title" className="overflow-hidden rounded-[var(--radius-xl)] bg-white">
    <div className="flex items-start gap-4 p-4">
      <MapPin className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[var(--ink-500)]" strokeWidth={1.5} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <h2 id="meeting-point-title" className="text-xs text-[var(--ink-500)]">Point de rendez-vous</h2>
        {lines.length ? lines.map(line => <p key={line} dir="auto" className="text-sm font-semibold text-[var(--ink-950)] first:mt-0.5">{line}</p>)
          : <p className="mt-0.5 text-sm font-semibold text-[var(--ink-950)]">{[place.city, place.wilaya].filter(Boolean).join(', ')}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <a href={directionsUrl(query)} target="_blank" rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[var(--forest)] px-4 text-sm font-semibold text-[var(--forest-ink)] transition-colors hover:bg-[var(--ink-800)]">
            <Navigation className="h-4 w-4" aria-hidden="true" />Itinéraire
          </a>
          {organizerLink && <a href={organizerLink} target="_blank" rel="noopener noreferrer nofollow ugc"
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--line-strong)] px-4 text-sm font-semibold text-[var(--ink-800)] transition-colors hover:bg-[var(--bg-muted)]">
            <ExternalLink className="h-4 w-4" aria-hidden="true" />Lien de l’organisateur
          </a>}
        </div>
      </div>
    </div>
    <div className="relative h-56 border-t border-[var(--line)] bg-[var(--bg-muted)]">
      {showMap
        ? <iframe title="Carte du point de rendez-vous" src={mapEmbedUrl(query)} loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full border-0" />
        : <button type="button" onClick={() => setShowMap(true)} className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm font-semibold text-[var(--ink-800)] transition-colors hover:bg-[var(--line)]">
            <MapIcon className="h-6 w-6 text-[var(--ink-500)]" strokeWidth={1.5} aria-hidden="true" />
            Afficher la carte
            <span className="text-xs font-normal text-[var(--ink-500)]">Chargée depuis Google Maps</span>
          </button>}
    </div>
    {showMap && <button type="button" className="w-full py-3 text-sm font-semibold text-[var(--ink-800)]" onClick={() => setShowMap(false)}>Fermer la carte</button>}
  </section>
}
