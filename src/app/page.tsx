import { HomeDiscovery } from '@/components/events/HomeDiscovery'
import { CategoriesSection } from '@/components/events/CategoriesSection'
import { HowItWorksSection } from '@/components/layout/HowItWorksSection'
import { SafetySection } from '@/components/layout/SafetySection'
import { Footer } from '@/components/layout/Footer'
import { PWAInstallBanner } from '@/components/layout/PWAInstallBanner'

export default function HomePage() {
  return (
    <>
      <HomeDiscovery />

      <CategoriesSection />
      <HowItWorksSection />
      <SafetySection />
      <Footer />
      <PWAInstallBanner />
    </>
  )
}
