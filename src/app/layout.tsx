import type { Metadata, Viewport } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import { AuthProvider } from '@/context/AuthContext';
import { PWAInstallBanner } from '@/components/PWAInstallBanner';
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
  title: {
    default: 'FazOfertas — Ofertas Locais em Todo o Brasil',
    template: '%s | FazOfertas',
  },
  description:
    'Descubra promoções e ofertas locais na sua cidade em um feed rápido e direto pelo WhatsApp.',
  manifest: '/manifest.webmanifest',
};

export const viewport: Viewport = {
  themeColor: '#E1306C',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${jakarta.variable} ${inter.variable}`}>
      <body className="min-h-screen font-sans">
        <AuthProvider>
          {children}
          <PWAInstallBanner />
        </AuthProvider>
      </body>
    </html>
  );
}
