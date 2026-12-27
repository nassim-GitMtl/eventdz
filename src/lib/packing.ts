// "Quoi apporter": suggestions for organizers, and a checklist for members.
// The list is stored as plain text, one item per line, so older free-text
// lists ("Eau, repas, crème solaire") keep working.

const ALWAYS = ['Pièce d’identité', 'Téléphone chargé', 'Bouteille d’eau']

const BY_CATEGORY: Record<number, string[]> = {
  1: ['Chaussures de randonnée', 'Eau (1,5 L minimum)', 'Sac à dos 20–30 L', 'Repas et en-cas', 'Veste coupe-vent', 'Lampe frontale', 'Petite trousse de secours', 'Bâtons de marche'], // Randonnée
  2: ['Maillot de bain', 'Serviette', 'Crème solaire', 'Lunettes de soleil', 'Sandales', 'Parasol', 'Glacière'], // Plage
  3: ['Crampons', 'Protège-tibias', 'Tenue de sport', 'Serviette', 'Gourde'], // Football
  4: ['Goûter pour les enfants', 'Lingettes', 'Vêtements de rechange', 'Couverture de pique-nique'], // Famille
  5: ['Carnet', 'Appareil photo', 'Tenue correcte'], // Culturel
  6: ['Appétit', 'Boîte pour les restes'], // Gastronomie
  7: ['Ordinateur portable', 'Chargeur', 'Carnet et stylo'], // Études
  8: ['Cartes de visite', 'Chargeur'], // Networking
  9: ['Cartes de visite', 'Ordinateur portable', 'Chargeur'], // Business
  10: ['Passeport ou carte d’identité', 'Batterie externe', 'Vêtements pour 2 jours', 'Trousse de toilette', 'Espèces en dinars', 'Médicaments personnels'], // Voyage
  11: ['Tenue correcte', 'Tapis de prière'], // Religieux
  12: ['Gants de travail', 'Vêtements qui peuvent se salir', 'Casquette'], // Bénévolat
  13: ['Goûter', 'Vêtements de rechange', 'Autorisation parentale'], // Enfants
  15: ['Carte d’étudiant'], // Étudiants
  16: ['Bouchons d’oreilles', 'Billet ou confirmation'], // Musique
  17: ['Tenue de sport', 'Baskets', 'Serviette', 'Gourde'], // Sports
}

const SUMMER = ['Crème solaire', 'Casquette ou chapeau', 'Lunettes de soleil']
const WINTER = ['Veste chaude', 'Bonnet et gants', 'Vêtements de pluie']

const key = (item: string) => item.toLocaleLowerCase('fr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

/** The items of a stored list: one per line, or separated by commas, semicolons or bullets. */
export function packingItems(text: string | null | undefined): string[] {
  if (!text) return []
  const items = text.split(/\n|;|•|,(?![^(]*\))(?!\d)/).map(item => item.replace(/^\s*[-–*·]\s*/, '').trim()).filter(Boolean)
  const seen = new Set<string>()
  return items.filter(item => !seen.has(key(item)) && seen.add(key(item)))
}

export const hasPackingItem = (text: string, item: string) => packingItems(text).some(existing => key(existing) === key(item))

/** Adds or removes one item, writing the list back one item per line. */
export function togglePackingItem(text: string, item: string): string {
  const items = packingItems(text)
  return (hasPackingItem(text, item) ? items.filter(existing => key(existing) !== key(item)) : [...items, item]).join('\n')
}

/** What an organizer might add, for this kind of outing and season, minus what is already listed. */
export function packingSuggestions(categoryId: number | null | undefined, month0: number | null, current: string): string[] {
  const season = month0 == null ? [] : month0 >= 4 && month0 <= 8 ? SUMMER : month0 === 11 || month0 <= 1 ? WINTER : []
  const outdoor = categoryId === 1 || categoryId === 2 || categoryId === 10 || categoryId === 12
  const pool = [...(BY_CATEGORY[categoryId ?? 0] ?? []), ...(outdoor ? season : []), ...ALWAYS]
  const seen = new Set(packingItems(current).map(key))
  return pool.filter(item => !seen.has(key(item)) && seen.add(key(item)))
}
