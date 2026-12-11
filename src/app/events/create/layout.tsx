import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'

export default async function CreateEventLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile()
  if (!profile) redirect('/login?redirectTo=%2Forganizer-access')
  if (profile.is_banned) redirect('/')
  if (!['organizer', 'verified_organizer', 'admin'].includes(profile.role)) redirect('/organizer-access')
  return children
}
