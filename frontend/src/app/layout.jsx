import '@/styles/site.css';
import '@/styles/booking.css';
import '@/styles/portal.css';
import '@/styles/admin.css';
import SiteEffects from '@/components/SiteEffects';
import SiteFooter from '@/components/SiteFooter';
import SiteHeader from '@/components/SiteHeader';
import WhatsAppButton from '@/components/WhatsAppButton';
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.ma-lumiere.in';
const defaultTitle = 'Ma Lumi\u00e8re | Skin & Aesthetic Clinic in Mira Road East';
const defaultDescription = 'Ma Lumi\u00e8re is a medical skin and aesthetic care clinic in Mira Road East, offering consultations for acne, pigmentation, hair loss and injectables.';
export const metadata = {
    metadataBase: new URL(siteUrl),
    title: {
        default: defaultTitle,
        template: '%s | Ma Lumi\u00e8re',
    },
    description: defaultDescription,
    alternates: {
        canonical: '/',
    },
    openGraph: {
        type: 'website',
        locale: 'en_IN',
        url: '/',
        siteName: 'Ma Lumi\u00e8re',
        title: defaultTitle,
        description: defaultDescription,
        images: [
            {
                url: '/assets/images/hero.jpg',
                width: 1200,
                height: 630,
                alt: 'Ma Lumi\u00e8re skin and aesthetic clinic in Mira Road East',
            },
        ],
    },
    twitter: {
        card: 'summary_large_image',
        title: defaultTitle,
        description: defaultDescription,
        images: ['/assets/images/hero.jpg'],
    },
    icons: {
        icon: '/favicon.ico',
        apple: '/assets/images/apple-touch-icon.png',
    },
};
export const viewport = {
    width: 'device-width',
    initialScale: 1,
    themeColor: '#0a0806',
};
export default function RootLayout({ children }) {
    return (<html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com"/>
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous"/>
        <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500;1,600&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet"/>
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
        <WhatsAppButton />
        <SiteEffects />
      </body>
    </html>);
}
