import { pages, posts, treatments, taxonomies } from '@/data';

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.ma-lumiere.in').replace(/\/$/, '');

const EXCLUDED_PATHS = new Set(['/sample-page/', '/admin/', '/patient-portal/']);

function entry(path, { lastModified, changeFrequency, priority }) {
  return {
    url: `${siteUrl}${path}`,
    ...(lastModified ? { lastModified } : {}),
    ...(changeFrequency ? { changeFrequency } : {}),
    ...(priority !== undefined ? { priority } : {}),
  };
}

export default function sitemap() {
  const staticPages = pages
    .filter((page) => page.path && !EXCLUDED_PATHS.has(page.path) && page.slug !== 'sample-page')
    .map((page) => {
      if (page.path === '/') return entry(page.path, { changeFrequency: 'weekly', priority: 1 });
      if (page.path === '/book-consultation/' || page.path === '/contact/') {
        return entry(page.path, { changeFrequency: 'monthly', priority: 0.9 });
      }
      return entry(page.path, { changeFrequency: 'monthly', priority: 0.8 });
    });

  const treatmentEntries = treatments.map((treatment) =>
    entry(treatment.path, { changeFrequency: 'monthly', priority: 0.8 }),
  );

  const categoryEntries = (taxonomies.treatment_category ?? []).map((term) =>
    entry(term.url, { changeFrequency: 'monthly', priority: 0.7 }),
  );

  const postEntries = posts.map((post) =>
    entry(post.path, { lastModified: post.date ? new Date(post.date) : undefined, changeFrequency: 'monthly', priority: 0.7 }),
  );

  const resultEntries = [entry('/results/acne-treatment-case-reference/', { changeFrequency: 'yearly', priority: 0.5 })];

  const seen = new Set();
  return [...staticPages, ...treatmentEntries, ...categoryEntries, ...postEntries, ...resultEntries].filter((item) => {
    if (seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  });
}
