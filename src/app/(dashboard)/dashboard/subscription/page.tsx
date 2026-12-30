import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { isAppUserAgent } from '@/lib/in-app'
import { SubscriptionContent } from './SubscriptionContent'

// Subscriptions are sold on the website only: the app stores require their own
// payment system for digital purchases, so the mobile apps never show this page.
export default async function SubscriptionPage() {
  if (isAppUserAgent((await headers()).get('user-agent') ?? '')) redirect('/dashboard')
  return <SubscriptionContent />
}
