import type { Metadata, Viewport } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import { AuthProvider } from '@/context/AuthContext';
import { PWAInstallBanner } from '@/components/PWAInstallBanner';
import { getAppBaseUrl } from '@/lib/utils';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(getAppBaseUrl()),
  title: {
    default: 'FazOfertas — Ofertas Locais em Todo o Brasil',
    template: '%s | FazOfertas',
  },
  description:
    'Descubra promoções e ofertas locais na sua cidade em um feed rápido e direto pelo WhatsApp.',
  manifest: '/manifest.webmanifest',
  openGraph: {
    siteName: 'FazOfertas',
    type: 'website',
    locale: 'pt_BR',
    title: 'FazOfertas — Ofertas Locais em Todo o Brasil',
    description:
      'Descubra promoções e ofertas locais na sua cidade em um feed rápido e direto pelo WhatsApp.',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'FazOfertas — Ofertas Locais + Mercado Livre' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'FazOfertas — Ofertas Locais em Todo o Brasil',
    description:
      'Descubra promoções e ofertas locais na sua cidade em um feed rápido e direto pelo WhatsApp.',
    images: ['/og-image.png'],
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { url: '/icons/logo.svg', type: 'image/svg+xml' },
    ],
    apple: [
      { url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F0F1F4' },
    { media: '(prefers-color-scheme: dark)', color: '#0F241C' },
  ],
  width: 'device-width',
  initialScale: 1,
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('fazofertas-theme');var r=document.documentElement;if(t==='light'){r.classList.remove('dark');}else{r.classList.add('dark');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${jakarta.variable} ${inter.variable} dark`}
      suppressHydrationWarning
    >
      <body className="min-h-screen font-sans">
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <AuthProvider>
          {children}
          <PWAInstallBanner />
        </AuthProvider>
      </body>
    </html>
  );
}
