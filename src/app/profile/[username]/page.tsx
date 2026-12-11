import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import { PublicProfileClient } from './PublicProfileClient'
import { getPublicProfiles } from '@/lib/public-profiles'

interface Props { params: Promise<{ username: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params
  const supabase = await createServerSupabaseClient()
  const { data } = await supabase.from('public_profiles').select('full_name, bio').eq('username', username).single()
  if (!data) return {}
  return { title: `${data.full_name} — Event DZ`, description: data.bio ?? undefined }
}

export default async function PublicProfilePage({ params }: Props) {
  const { username } = await params
  const supabase = await createServerSupabaseClient()

  const { data: basicProfile } = await supabase
    .from('public_profiles')
    .select('user_id')
    .eq('username', username)
    .single()

  if (!basicProfile) notFound()
  const profiles = await getPublicProfiles(supabase, [basicProfile.user_id])
  const profile = profiles.get(basicProfile.user_id)
  if (!profile) notFound()
  if (profile.wilaya_id) {
    const { data: wilaya } = await supabase.from('wilayas').select('name_fr').eq('id', profile.wilaya_id).single()
    if (wilaya) profile.wilaya = wilaya
  }
  return <PublicProfileClient profile={profile} />
}
