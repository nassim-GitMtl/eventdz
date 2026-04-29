import { Suspense } from 'react'
import { LandingHero } from '@/components/layout/LandingHero'
import { FeaturedEventsSection } from '@/components/events/FeaturedEventsSection'
import { CategoriesSection } from '@/components/events/CategoriesSection'
import { HowItWorksSection } from '@/components/layout/HowItWorksSection'
import { SafetySection } from '@/components/layout/SafetySection'
import { Footer } from '@/components/layout/Footer'
import { EventListSkeleton } from '@/components/ui/Skeleton'
import { PWAInstallBanner } from '@/components/layout/PWAInstallBanner'

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <LandingHero />

      <Suspense fallback={<div className="px-4 py-8"><EventListSkeleton count={6} /></div>}>
        <FeaturedEventsSection />
      </Suspense>

      <CategoriesSection />
      <HowItWorksSection />
      <SafetySection />
      <PWAInstallBanner />
      <Footer />
    </div>
  )
}
