import type { Metadata, Viewport } from 'next'
import { Fraunces, Manrope, Noto_Sans_Arabic } from 'next/font/google'
import { Toaster } from 'react-hot-toast'
import { TopNav } from '@/components/layout/TopNav'
import { BottomNav } from '@/components/layout/BottomNav'
import { KeyboardAware } from '@/components/layout/KeyboardAware'
import { NativePushSync } from '@/components/layout/NativePushSync'
import { AuthProvider } from '@/contexts/AuthContext'
import { LocaleProvider } from '@/contexts/LocaleContext'
import { ActivityProvider } from '@/contexts/ActivityContext'
import { AppMain } from '@/components/layout/AppMain'
import { ServiceWorkerRegistrar } from '@/components/layout/ServiceWorkerRegistrar'
import './globals.css'

const uiFont = Manrope({ subsets: ['latin'], variable: '--font-ui', display: 'swap' })
const displayFont = Fraunces({ subsets: ['latin'], variable: '--font-display', display: 'swap' })
const arabicFont = Noto_Sans_Arabic({ subsets: ['arabic'], variable: '--font-arabic', display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'https://eventdz-khaki.vercel.app'),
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
    url: process.env.NEXT_PUBLIC_APP_URL ?? 'https://eventdz-khaki.vercel.app',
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
  themeColor: '#b84e2b',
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
            <ServiceWorkerRegistrar />
            <Toaster
              position="top-center"
              toastOptions={{
                duration: 3000,
                style: {
                  background: 'rgba(27, 36, 42, 0.94)',
                  color: '#fffdf9',
                  borderRadius: '18px',
                  padding: '12px 16px',
                  fontSize: '14px',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  boxShadow: '0 18px 40px rgba(23, 30, 35, 0.18)',
                },
                success: { iconTheme: { primary: '#1c8a79', secondary: '#fff' } },
                error: { iconTheme: { primary: '#d8593f', secondary: '#fff' } },
              }}
            />
            </ActivityProvider>
          </AuthProvider>
        </LocaleProvider>
      </body>
    </html>
  )
}
