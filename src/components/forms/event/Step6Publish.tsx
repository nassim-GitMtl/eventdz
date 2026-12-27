'use client'

import { fromAlgiersInput } from '@/lib/algiers-time'
import Image from 'next/image'
import { Calendar, MapPin, Users } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Badge, FreeBadge } from '@/components/ui/Badge'
import { CATEGORIES } from '@/data/categories'
import { WILAYAS } from '@/data/wilayas'
import { formatDate } from '@/lib/utils'
import type { CreateEventFormData } from '@/types'
import { PhotoPreview } from './Step1BasicInfo'
import { socialLink } from '@/lib/event-media'

interface Props {
  formData: CreateEventFormData
  onDraft: () => void
  loading: boolean
  /** Editing an event that is already published. */
  live?: boolean
}

export function Step6Publish({ formData, onDraft, loading, live = false }: Props) {
  const category = CATEGORIES.find(c => c.id === formData.category_id)
  const wilaya = WILAYAS.find(w => w.id === formData.wilaya_id)
  const existingCover = formData.existing_images?.find(image => image.is_cover) ?? formData.existing_images?.[0]

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl text-[var(--ink-950)] mb-1">Prêt à publier ?</h2>
        <p className="text-sm text-[var(--ink-700)]">Vérifiez votre événement avant de le publier.</p>
      </div>

      {/* Preview card */}
      <div className="bg-gradient-to-br from-[var(--bg-muted)] to-[var(--bg-muted)] border border-[var(--line-strong)] rounded-2xl p-4 space-y-3">
        {existingCover ? <div className="relative h-40 overflow-hidden rounded-xl"><Image src={existingCover.url} alt="Photo principale" fill sizes="(max-width: 640px) 100vw, 600px" className="object-cover" /></div> : formData.images[0] ? <div className="h-40 overflow-hidden rounded-xl"><PhotoPreview file={formData.images[0]} /></div> : null}
        <p className="text-xs text-[var(--ink-700)]">{(formData.existing_images?.length ?? 0) + formData.images.length} / 3 photos</p>
        <div className="flex flex-wrap gap-2">{(formData.social_links ?? []).map((link, i) => {
          const safe = socialLink(link)
          return safe ? <a key={i} href={safe.url} target="_blank" rel="noopener noreferrer" className="text-sm underline">{safe.label}</a> : null
        })}</div>

        <h3 className="font-display text-xl text-[var(--ink-950)]">{formData.title || 'Titre de l\'événement'}</h3>

        <div className="flex flex-wrap gap-2">
          {category && <Badge variant="default">{category.name_fr}</Badge>}
          {formData.pricing_type === 'free' ? <FreeBadge /> : (
            <Badge variant="warning">{formData.price} DZD</Badge>
          )}
          {formData.is_women_only && <Badge>Femmes</Badge>}
          {formData.is_family_friendly && <Badge>Famille</Badge>}
        </div>

        <div className="space-y-1.5 text-sm text-[var(--ink-700)]">
          {formData.start_date && (
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[var(--ink-500)]" />
              {formatDate(fromAlgiersInput(formData.start_date), 'fr', 'EEEE d MMMM yyyy • HH:mm')}
            </div>
          )}
          {(wilaya || formData.is_online) && (
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[var(--ink-500)]" />
              {formData.is_online ? 'En ligne' : wilaya?.name_fr}
            </div>
          )}
          {formData.max_participants && (
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--ink-500)]" />
              Max {formData.max_participants} participants
            </div>
          )}
        </div>

        {formData.description && (
          <p className="text-sm text-[var(--ink-700)] line-clamp-3">{formData.description}</p>
        )}
      </div>

      {/* Publication notes */}
      <div className="bg-[var(--bg-muted)] border border-[var(--line)] rounded-xl p-4">
        <h4 className="mb-2 font-semibold text-[var(--ink-800)]">À savoir</h4>
        {live ? <ul className="list-disc space-y-1 pl-4 text-sm text-[var(--ink-800)]">
          <li>Vos modifications sont publiées immédiatement.</li>
          <li>Les inscrits reçoivent une notification si l’horaire, le point de rendez-vous ou le lien change.</li>
          <li>Pour un imprévu de dernière minute, envoyez aussi une annonce urgente depuis le tableau de bord.</li>
        </ul> : <ul className="list-disc space-y-1 pl-4 text-sm text-[var(--ink-800)]">
          <li>Votre événement sera soumis à modération avant publication.</li>
          <li>Une fois approuvé, il sera visible par tous les utilisateurs.</li>
          <li>Vous pouvez modifier votre événement après publication.</li>
          <li>La création est réservée aux organisateurs approuvés par notre équipe.</li>
        </ul>}
      </div>

      {!live && <Button
        type="button"
        variant="ghost"
        fullWidth
        onClick={onDraft}
        disabled={loading}
      >
        Sauvegarder en brouillon
      </Button>}
    </div>
  )
}
