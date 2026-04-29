'use client'

import { useRef } from 'react'
import { Upload, X } from 'lucide-react'
import { Input, Textarea, Select } from '@/components/ui/Input'
import { useLocale } from '@/hooks/useLocale'
import { CATEGORIES } from '@/data/categories'
import type { CreateEventFormData } from '@/types'

interface Props {
  formData: CreateEventFormData
  update: (key: keyof CreateEventFormData, value: unknown) => void
  errors: Record<string, string>
}

export function Step1BasicInfo({ formData, update, errors }: Props) {
  const { t } = useLocale()
  const fileRef = useRef<HTMLInputElement>(null)

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    const validFiles = files.filter(f => {
      if (f.size > 10 * 1024 * 1024) return false // 10MB max
      return f.type.startsWith('image/')
    })
    if (validFiles.length < files.length) {
      alert('Certaines images dépassent 10MB ou ne sont pas des images valides.')
    }
    update('images', [...formData.images, ...validFiles].slice(0, 5))
  }

  const removeImage = (index: number) => {
    const newImages = [...formData.images]
    newImages.splice(index, 1)
    update('images', newImages)
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-gray-900 mb-1">📝 Informations de base</h2>
        <p className="text-sm text-gray-500">Décrivez votre événement pour attirer les participants.</p>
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
        options={CATEGORIES.map(c => ({ value: c.id, label: `${c.icon} ${c.name_fr}` }))}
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
          { value: 'fr', label: '🇫🇷 Français' },
          { value: 'ar', label: '🇩🇿 Arabe / Darija' },
          { value: 'en', label: '🇬🇧 Anglais' },
        ]}
      />

      {/* Visibility */}
      <div>
        <label className="text-sm font-medium text-gray-700 mb-2 block">Visibilité</label>
        <div className="grid grid-cols-2 gap-3">
          {[
            { value: true, label: '🌍 Public', desc: 'Visible par tous' },
            { value: false, label: '🔒 Privé', desc: 'Sur invitation' },
          ].map(opt => (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => update('is_public', opt.value)}
              className={`p-3 rounded-xl border-2 text-left transition-all ${
                formData.is_public === opt.value
                  ? 'border-orange-400 bg-orange-50'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <p className="font-medium text-sm text-gray-900">{opt.label}</p>
              <p className="text-xs text-gray-500">{opt.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Image upload */}
      <div>
        <label className="text-sm font-medium text-gray-700 mb-2 block">
          Photos de l&apos;événement <span className="text-gray-400">(max 5, 10MB chacune)</span>
        </label>
        <div className="grid grid-cols-3 gap-2">
          {formData.images.map((file, i) => (
            <div key={i} className="relative aspect-square rounded-xl overflow-hidden bg-gray-100">
              <img
                src={URL.createObjectURL(file)}
                alt={`Image ${i + 1}`}
                className="w-full h-full object-cover"
              />
              {i === 0 && (
                <span className="absolute top-1 left-1 text-xs bg-black/50 text-white rounded-full px-1.5 py-0.5">
                  Cover
                </span>
              )}
              <button
                type="button"
                onClick={() => removeImage(i)}
                className="absolute top-1 right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
          {formData.images.length < 5 && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="aspect-square rounded-xl border-2 border-dashed border-gray-300 hover:border-orange-400 hover:bg-orange-50 flex flex-col items-center justify-center gap-1 transition-colors"
            >
              <Upload className="w-5 h-5 text-gray-400" />
              <span className="text-xs text-gray-400">Ajouter</span>
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleImageUpload}
          className="hidden"
        />
      </div>
    </div>
  )
}
