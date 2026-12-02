import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@/styles/site.css';
import '@/styles/booking.css';
import '@/styles/portal.css';
import '@/styles/admin.css';
import SiteEffects from '@/components/SiteEffects';
import SiteFooter from '@/components/SiteFooter';
import SiteHeader from '@/components/SiteHeader';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Ma Lumi\u00e8re | Skin & Aesthetic Clinic in Mira Road East',
    template: '%s | Ma Lumi\u00e8re',
  },
  description:
    'Ma Lumi\u00e8re is a medical skin and aesthetic care clinic in Mira Road East, offering consultations for acne, pigmentation, hair loss and injectables.',
  icons: {
    icon: '/favicon.ico',
    apple: '/assets/images/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0a0806',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500;1,600&family=Manrope:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <a className="skip-link screen-reader-text" href="#primary">
          Skip to content
        </a>
        <SiteHeader />
        <main id="primary" className="site-main">
          {children}
        </main>
        <SiteFooter />
        <SiteEffects />
      </body>
    </html>
  );
}
