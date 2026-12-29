'use client'

import { useRef, useEffect, useState } from 'react'
import Image from 'next/image'
import { Upload, X } from 'lucide-react'
import { Input, Textarea, Select } from '@/components/ui/Input'
import { useLocale } from '@/hooks/useLocale'
import { CATEGORIES } from '@/data/categories'
import type { CreateEventFormData } from '@/types'
import { EVENT_IMAGE_TYPES, MAX_EVENT_IMAGE_BYTES, MAX_EVENT_PHOTOS } from '@/lib/event-media'

export function PhotoPreview({ file }: { file: File }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    const preview = URL.createObjectURL(file)
    // The object URL must be created and revoked in the same effect (Strict Mode safe).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(preview)
    return () => URL.revokeObjectURL(preview)
  }, [file])
  // Local blob: URLs cannot go through the Next.js image optimizer.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url || undefined} alt="Photo sélectionnée" className="w-full h-full object-cover" />
}

interface Props {
  formData: CreateEventFormData
  update: (key: keyof CreateEventFormData, value: unknown) => void
  errors: Record<string, string>
}

export function Step1BasicInfo({ formData, update, errors }: Props) {
  const { t } = useLocale()
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploadError, setUploadError] = useState('')
  const existing = [...(formData.existing_images ?? [])].sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || a.order_index - b.order_index)
  const photoCount = existing.length + formData.images.length
  const links = formData.social_links ?? []

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    const validFiles = files.filter(f => {
      return f.size > 0 && f.size <= MAX_EVENT_IMAGE_BYTES && EVENT_IMAGE_TYPES.includes(f.type)
    })
    if (validFiles.length < files.length) {
      setUploadError('Utilisez des photos JPG, PNG ou WebP de 10 Mo maximum.')
    } else if (files.length + photoCount > MAX_EVENT_PHOTOS) {
      setUploadError('Trois photos maximum : une principale et deux supplémentaires.')
    } else {
      setUploadError('')
    }
    update('images', [...formData.images, ...validFiles].slice(0, Math.max(0, MAX_EVENT_PHOTOS - existing.length)))
    e.target.value = ''
  }

  const removeImage = (index: number) => {
    const newImages = [...formData.images]
    newImages.splice(index, 1)
    update('images', newImages)
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl text-[var(--ink-950)] mb-1">Informations de base</h2>
        <p className="text-sm text-[var(--ink-700)]">Décrivez votre événement pour attirer les participants.</p>
      </div>

      <Input
        label={t('eventTitle')}
        value={formData.title}
        onChange={e => update('title', e.target.value)}
        error={errors.title}
        placeholder="Ex: Randonnée Chréa, Sortie plage Tipaza..."
        required
        maxLength={100}
      />

      <Select
        label={t('category')}
        value={formData.category_id}
        onChange={e => update('category_id', Number(e.target.value))}
        error={errors.category_id}
        options={CATEGORIES.map(c => ({ value: c.id, label: c.name_fr }))}
        required
      />

      <Textarea
        label={t('description')}
        value={formData.description}
        onChange={e => update('description', e.target.value)}
        error={errors.description}
        placeholder="Décrivez en détail votre événement: programme, ambiance, ce que les participants vont vivre..."
        required
        rows={5}
      />

      {/* Language */}
      <Select
        label="Langue de l'événement"
        value={formData.language}
        onChange={e => update('language', e.target.value)}
        options={[
          { value: 'fr', label: 'Français' },
          { value: 'ar', label: 'Arabe / Darija' },
          { value: 'en', label: 'Anglais' },
        ]}
      />

      {/* Visibility */}
      <div>
        <label className="text-sm font-medium text-[var(--ink-800)] mb-2 block">Visibilité</label>
        <div className="grid grid-cols-2 gap-3">
          {[
            { value: true, label: 'Public', desc: 'Visible par tous' },
            { value: false, label: 'Privé', desc: 'Sur invitation' },
          ].map(opt => (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => update('is_public', opt.value)}
              className={`p-3 rounded-xl border-2 text-left transition-colors ${
                formData.is_public === opt.value
                  ? 'border-[var(--brand)] bg-[var(--brand-light)]'
                  : 'border-[var(--line)] hover:border-[var(--line-strong)]'
              }`}
            >
              <p className="font-medium text-sm text-[var(--ink-950)]">{opt.label}</p>
              <p className="text-xs text-[var(--ink-700)]">{opt.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Image upload */}
      <div>
        <label className="text-sm font-medium text-[var(--ink-800)] mb-2 block">
          Photos de l&apos;événement <span className="text-[var(--ink-700)]">(1 obligatoire + 2 facultatives)</span>
        </label>
        <p className="mb-3 text-sm text-[var(--ink-700)]">La première photo est la couverture. JPG, PNG ou WebP, 10 Mo maximum par photo.</p>
        <div className="grid grid-cols-3 gap-2">
          {existing.map((image, i) => (
            <div key={image.id} className="relative aspect-square rounded-xl overflow-hidden bg-[var(--bg-muted)]">
              <Image src={image.url} alt={`Photo enregistrée ${i + 1}`} fill sizes="(max-width: 640px) 33vw, 200px" className="object-cover" />
              <button type="button" aria-label={`Retirer la photo enregistrée ${i + 1}`} onClick={() => update('existing_images', existing.filter(photo => photo.id !== image.id))} className="absolute top-1 right-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white"><X className="h-4 w-4" /></button>
              <span className="absolute bottom-1 left-1 text-xs bg-black/70 text-white rounded px-2 py-1">{i === 0 ? 'Principale' : 'Enregistrée'}</span>
            </div>
          ))}
          {formData.images.map((file, i) => (
            <div key={i} className="relative aspect-square rounded-xl overflow-hidden bg-[var(--bg-muted)]">
              <PhotoPreview file={file} />
              {existing.length === 0 && i === 0 && (
                <span className="absolute top-1 left-1 text-xs bg-black/50 text-white rounded-full px-1.5 py-0.5">
                  Principale
                </span>
              )}
              <button
                type="button"
                onClick={() => removeImage(i)}
                aria-label={`Retirer la photo ${existing.length + i + 1}`}
                className="absolute top-1 right-1 w-5 h-5 bg-[var(--danger)] text-white rounded-full flex items-center justify-center"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
          {photoCount < MAX_EVENT_PHOTOS && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="aspect-square rounded-xl border-2 border-dashed border-[var(--line-strong)] hover:border-[var(--brand)] hover:bg-[var(--bg-muted)] flex flex-col items-center justify-center gap-1 transition-colors"
            >
              <Upload className="w-5 h-5 text-[var(--ink-500)]" />
              <span className="text-xs text-[var(--ink-700)]">{photoCount === 0 ? 'Photo principale *' : 'Photo facultative'}</span>
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept={EVENT_IMAGE_TYPES.join(',')}
          multiple
          onChange={handleImageUpload}
          className="hidden"
        />
        {(uploadError || errors.images) && <p role="alert" className="mt-2 text-sm text-[var(--danger)]">{uploadError || errors.images}</p>}
      </div>

      <div className="space-y-3 border-t border-[var(--line)] pt-5">
        <h3 className="text-sm font-medium text-[var(--ink-800)]">Réseaux sociaux <span className="text-[var(--ink-700)]">(facultatif)</span></h3>
        <p className="text-sm text-[var(--ink-700)]">Jusqu&apos;à trois liens : Instagram, Facebook, TikTok, YouTube, X, LinkedIn, WhatsApp ou Telegram.</p>
        {Array.from({ length: 3 }, (_, i) => (
          <Input key={i} label={`Lien social ${i + 1}`} type="url" placeholder="https://www.instagram.com/votre-page" value={links[i] ?? ''} maxLength={500}
            onChange={e => { const next = [...links]; next[i] = e.target.value; update('social_links', next) }} />
        ))}
        {errors.social_links && <p role="alert" className="text-sm text-[var(--danger)]">{errors.social_links}</p>}
      </div>
    </div>
  )
}
