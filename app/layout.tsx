import './globals.css';
import { Providers } from './providers';
import { VersionDisplay } from '@/components/version-display';
import type { Metadata, Viewport } from 'next';

export const viewport: Viewport = {
  themeColor: '#f59e0b',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  title: {
    default: 'ReseautageClub - Réseau d\'Entrepreneurs',
    template: '%s | ReseautageClub'
  },
  description: 'Réseau d\'entrepreneurs pour partager des idées et construire ensemble',
  keywords: ['entrepreneurs', 'réseau', 'business', 'networking', 'startups'],
  authors: [{ name: 'ReseautageClub' }],
  creator: 'ReseautageClub',
  publisher: 'ReseautageClub',
  manifest: '/site.webmanifest',
  icons: {
    icon: [
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-48x48.png', sizes: '48x48', type: 'image/png' },
      { url: '/favicon-64x64.png', sizes: '64x64', type: 'image/png' },
      { url: '/favicon-128x128.png', sizes: '128x128', type: 'image/png' },
      { url: '/favicon-256x256.png', sizes: '256x256', type: 'image/png' },
      { url: '/favicon.ico', sizes: 'any' }
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
      { url: '/apple-touch-icon-57x57.png', sizes: '57x57', type: 'image/png' },
      { url: '/apple-touch-icon-60x60.png', sizes: '60x60', type: 'image/png' },
      { url: '/apple-touch-icon-72x72.png', sizes: '72x72', type: 'image/png' },
      { url: '/apple-touch-icon-76x76.png', sizes: '76x76', type: 'image/png' },
      { url: '/apple-touch-icon-114x114.png', sizes: '114x114', type: 'image/png' },
      { url: '/apple-touch-icon-120x120.png', sizes: '120x120', type: 'image/png' },
      { url: '/apple-touch-icon-144x144.png', sizes: '144x144', type: 'image/png' },
      { url: '/apple-touch-icon-152x152.png', sizes: '152x152', type: 'image/png' },
      { url: '/apple-touch-icon-167x167.png', sizes: '167x167', type: 'image/png' },
      { url: '/apple-touch-icon-180x180.png', sizes: '180x180', type: 'image/png' },
      { url: '/apple-touch-icon-1024x1024.png', sizes: '1024x1024', type: 'image/png' }
    ],
    other: [
      { rel: 'mask-icon', url: '/safari-pinned-tab.svg', color: '#f59e0b' }
    ]
  },
  appleWebApp: {
    statusBarStyle: 'black-translucent',
    title: 'ReseautageClub'
  },
  formatDetection: {
    telephone: false
  },
  openGraph: {
    type: 'website',
    siteName: 'ReseautageClub',
    title: 'ReseautageClub - Réseau d\'Entrepreneurs',
    description: 'Réseau d\'entrepreneurs pour partager des idées et construire ensemble',
    locale: 'fr_FR',
    images: [
      {
        url: '/logo_simple_square.png',
        width: 1200,
        height: 1200,
        alt: 'ReseautageClub Logo'
      }
    ]
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ReseautageClub - Réseau d\'Entrepreneurs',
    description: 'Réseau d\'entrepreneurs pour partager des idées et construire ensemble',
    images: ['/logo_simple_square.png']
  },
  other: {
    'mobile-web-app-capable': 'yes',
    'msapplication-TileColor': '#f59e0b',
    'msapplication-TileImage': '/mstile-144x144.png',
    'msapplication-config': '/browserconfig.xml'
  }
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html id="root-html" lang="en" className="root-html" suppressHydrationWarning>
      <body id="root-body" className="root-body" suppressHydrationWarning>
        <Providers>
          <div id="app-container" className="app-container">
            {children}
          </div>
          <VersionDisplay />
        </Providers>
      </body>
    </html>
  );
}
