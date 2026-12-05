const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.ma-lumiere.in';

export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin/', '/api/', '/patient-portal/', '/sample-page/'],
      },
    ],
    sitemap: `${siteUrl.replace(/\/$/, '')}/sitemap.xml`,
    host: siteUrl.replace(/\/$/, ''),
  };
}
