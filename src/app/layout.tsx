import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import { Toaster } from 'react-hot-toast'
import { TopNav } from '@/components/layout/TopNav'
import { BottomNav } from '@/components/layout/BottomNav'
import './globals.css'

const inter = Inter({ subsets: ['latin'], display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'https://event-dz.com'),
  title: 'Event DZ — Découvrez des événements en Algérie',
  description: 'La plateforme algérienne pour découvrir, créer et rejoindre des événements, sorties, randonnées, voyages et activités communautaires.',
  keywords: 'événements algérie, sorties alger, randonnée algérie, activités oran, meetup algérie',
  authors: [{ name: 'Event DZ' }],
  creator: 'Event DZ',
  manifest: '/manifest.json',
  icons: { icon: '/icon.png', apple: '/apple-touch-icon.png' },
  openGraph: {
    type: 'website',
    locale: 'fr_DZ',
    url: 'https://event-dz.com',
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
  themeColor: '#f97316',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" dir="ltr">
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="EventDZ" />
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body className={`${inter.className} bg-gray-50 antialiased`} suppressHydrationWarning>
        <TopNav />
        <main className="min-h-screen pt-16 pb-20 md:pb-0">
          {children}
        </main>
        <BottomNav />
        <Toaster
          position="top-center"
          toastOptions={{
            duration: 3000,
            style: {
              background: '#1f2937',
              color: '#fff',
              borderRadius: '12px',
              padding: '12px 16px',
              fontSize: '14px',
            },
            success: { iconTheme: { primary: '#10b981', secondary: '#fff' } },
            error: { iconTheme: { primary: '#ef4444', secondary: '#fff' } },
          }}
        />
      </body>
    </html>
  )
}
