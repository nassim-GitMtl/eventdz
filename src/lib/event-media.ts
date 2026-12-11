export const MAX_EVENT_PHOTOS = 3
export const EVENT_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_EVENT_IMAGE_BYTES = 10 * 1024 * 1024

const socialHosts = ['instagram.com', 'facebook.com', 'tiktok.com', 'youtube.com', 'youtu.be', 'x.com', 'twitter.com', 'linkedin.com', 'wa.me', 'whatsapp.com', 't.me']

export function socialLink(value: string): { url: string; label: string } | null {
  try {
    const url = new URL(value.trim())
    const host = url.hostname.toLowerCase().replace(/^www\./, '')
    if (value.length > 500 || url.protocol !== 'https:' || url.username || url.password || url.port || !socialHosts.some(domain => host === domain || host.endsWith(`.${domain}`))) return null
    return { url: url.href, label: host }
  } catch { return null }
}

export function eventMediaErrors(files: { type: string; size: number }[], existingCount: number, links: string[], requirePhoto = true) {
  const errors: Record<string, string> = {}
  const count = files.length + existingCount
  if (requirePhoto && count === 0) errors.images = 'Ajoutez une photo principale pour continuer.'
  if (count > MAX_EVENT_PHOTOS) errors.images = 'Maximum : une photo principale et deux photos supplémentaires.'
  if (files.some(file => !EVENT_IMAGE_TYPES.includes(file.type) || file.size > MAX_EVENT_IMAGE_BYTES || file.size === 0)) errors.images = 'Utilisez des photos JPG, PNG ou WebP de 10 Mo maximum.'
  if (links.length > 3 || links.some(link => link.trim() && !socialLink(link))) errors.social_links = 'Ajoutez au maximum trois liens HTTPS valides vers vos réseaux sociaux.'
  return errors
}
