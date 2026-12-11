import { Mountain, Waves, CircleDot, Users, Landmark, Utensils, BookOpen, Handshake, Briefcase, Compass, HeartHandshake, Baby, UserRound, GraduationCap, Music, Activity, Heart, CalendarDays, type LucideIcon } from 'lucide-react'

const icons: Record<string, LucideIcon> = {
  hiking: Mountain, beach: Waves, football: CircleDot, family: Users, cultural: Landmark,
  food: Utensils, study: BookOpen, networking: Handshake, business: Briefcase, travel: Compass,
  religious: Landmark, volunteering: HeartHandshake, kids: Baby, women: UserRound,
  students: GraduationCap, music: Music, sports: Activity, wedding: Heart,
}

export function CategoryIcon({ slug, className = 'h-5 w-5' }: { slug?: string; className?: string }) {
  const Icon = icons[slug ?? ''] ?? CalendarDays
  return <Icon className={className} strokeWidth={1.5} aria-hidden="true" />
}
