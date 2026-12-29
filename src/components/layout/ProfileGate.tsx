'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useAuth } from '@/hooks/useAuth'
import { isProfileComplete, profileGateAllows } from '@/lib/profile-contact'

/**
 * Signed-in members without a name or phone finish their profile first, so
 * organizers can always reach the people who join their outings. Sign-in,
 * setup and legal pages stay open; nothing happens until the profile loads.
 */
export function ProfileGate() {
  const { user, profile, loading } = useAuth()
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    if (!pathname) return
    if (!loading && user && profile && !isProfileComplete(profile) && !profileGateAllows(pathname)) {
      router.replace('/setup-profile?next=' + encodeURIComponent(pathname + window.location.search))
    }
  }, [loading, user, profile, pathname, router])

  return null
}
