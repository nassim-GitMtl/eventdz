import type { Metadata, Viewport } from 'next'
import { Outfit, Noto_Sans_Arabic } from 'next/font/google'
import { Toaster } from 'react-hot-toast'
import { TopNav } from '@/components/layout/TopNav'
import { BottomNav } from '@/components/layout/BottomNav'
import { KeyboardAware } from '@/components/layout/KeyboardAware'
import { NativePushSync } from '@/components/layout/NativePushSync'
import { AuthProvider } from '@/contexts/AuthContext'
import { ProfileGate } from '@/components/layout/ProfileGate'
import { LocaleProvider } from '@/contexts/LocaleContext'
import { ActivityProvider } from '@/contexts/ActivityContext'
import { AppMain } from '@/components/layout/AppMain'
import { ServiceWorkerRegistrar } from '@/components/layout/ServiceWorkerRegistrar'
import { IN_APP_SCRIPT } from '@/lib/in-app'
import './globals.css'

// Outfit, the brand's typeface: one variable family for interface text and for titles (set at 900).
const uiFont = Outfit({ subsets: ['latin', 'latin-ext'], variable: '--font-ui', display: 'swap' })
const displayFont = Outfit({ subsets: ['latin', 'latin-ext'], variable: '--font-display', display: 'swap' })
const arabicFont = Noto_Sans_Arabic({ subsets: ['arabic'], variable: '--font-arabic', display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'https://eventdz.amplify.app'),
  title: 'Event DZ — Découvrez des événements en Algérie',
  description: 'Découvrez les événements publiés en Algérie et demandez à participer. Création réservée aux organisateurs approuvés, publication après modération.',
  keywords: 'événements algérie, sorties alger, randonnée algérie, activités oran, meetup algérie',
  authors: [{ name: 'Event DZ' }],
  creator: 'Event DZ',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, title: 'EventDZ', statusBarStyle: 'default' },
  icons: { icon: '/icon.png', apple: '/apple-touch-icon.png' },
  openGraph: {
    type: 'website',
    locale: 'fr_DZ',
    url: process.env.NEXT_PUBLIC_APP_URL ?? 'https://eventdz.amplify.app',
    title: 'Event DZ — Événements en Algérie',
    description: 'Découvrez des événements, sorties et activités partout en Algérie.',
    siteName: 'Event DZ',
    images: [{ url: '/og-image.png', width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Event DZ',
    description: "La plateforme algérienne d'événements",
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
  userScalable: true,
  // Android Chrome: shrink the page above the keyboard instead of covering it.
  interactiveWidget: 'resizes-content',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" dir="ltr" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* In the iPhone and Android apps: no zoom and app behavior, before the first paint. */}
        <script dangerouslySetInnerHTML={{ __html: IN_APP_SCRIPT }} />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="EventDZ" />
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body
        className={`${uiFont.variable} ${displayFont.variable} ${arabicFont.variable} bg-[var(--bg-app)] text-[var(--ink-950)] antialiased`}
        suppressHydrationWarning
      >
        <LocaleProvider>
          <AuthProvider>
            <ActivityProvider>
            <TopNav />
            <AppMain>
              {children}
            </AppMain>
            <BottomNav />
            <KeyboardAware />
            <NativePushSync />
            <ProfileGate />
            <ServiceWorkerRegistrar />
            <Toaster
              position="top-center"
              toastOptions={{
                duration: 3000,
                style: {
                  background: '#111111',
                  color: '#f2f2f2',
                  borderRadius: '16px',
                  padding: '12px 16px',
                  fontSize: '14px',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  boxShadow: '0 12px 32px rgba(0, 0, 0, 0.2)',
                },
                success: { iconTheme: { primary: '#4ade80', secondary: '#111111' } },
                error: { iconTheme: { primary: '#de321b', secondary: '#ffffff' } },
              }}
            />
            </ActivityProvider>
          </AuthProvider>
        </LocaleProvider>
      </body>
    </html>
  )
}
