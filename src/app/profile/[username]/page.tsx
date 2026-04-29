import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import { PublicProfileClient } from './PublicProfileClient'

interface Props { params: Promise<{ username: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params
  const supabase = await createServerSupabaseClient()
  const { data } = await supabase.from('profiles').select('full_name, bio').eq('username', username).single()
  if (!data) return {}
  return { title: `${data.full_name} — Event DZ`, description: data.bio ?? undefined }
}

export default async function PublicProfilePage({ params }: Props) {
  const { username } = await params
  const supabase = await createServerSupabaseClient()

  const { data: profile } = await supabase
    .from('profiles')
    .select(`*, organizer_profile:organizer_profiles(*), wilaya:wilayas(name_fr)`)
    .eq('username', username)
    .single()

  if (!profile) notFound()
  return <PublicProfileClient profile={profile as never} />
}
