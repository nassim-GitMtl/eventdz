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
    <div className="app-page">
      <div className="app-frame">
        <LandingHero />

        <Suspense fallback={<div className="px-6 py-8 md:px-10"><EventListSkeleton count={4} /></div>}>
          <FeaturedEventsSection />
        </Suspense>

        <CategoriesSection />
        <HowItWorksSection />
        <SafetySection />
        <Footer />
      </div>
      <PWAInstallBanner />
    </div>
  )
}
