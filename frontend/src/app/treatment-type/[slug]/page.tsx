import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Breadcrumbs, PageHero, TreatmentCard } from '@/components/common';
import { taxonomies, treatments } from '@/data';

interface Props {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return (taxonomies.treatment_category ?? []).map((term) => ({ slug: term.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const term = (taxonomies.treatment_category ?? []).find((item) => item.slug === slug);
  if (!term) return {};
  return {
    title: `${term.name} Treatments | Ma Lumi\u00e8re`,
    description: `Explore ${term.name} treatments at Ma Lumi\u00e8re. Every plan begins with a consultation.`,
    alternates: { canonical: term.url },
  };
}

export default async function TreatmentCategoryPage({ params }: Props) {
  const { slug } = await params;
  const term = (taxonomies.treatment_category ?? []).find((item) => item.slug === slug);
  if (!term) notFound();

  const categoryTreatments = treatments.filter((treatment) =>
    treatment.categories.some((category) => category.id === term.id),
  );

  return (
    <>
      <PageHero
        title={term.name}
        lead={term.description || 'Explore the medical and aesthetic treatments available at Ma Lumi\u00e8re. Every treatment begins with a consultation.'}
        crumbs={[
          { label: 'Home', url: '/' },
          { label: 'Treatments', url: '/treatments/' },
          { label: term.name },
        ]}
        currentPath={term.url}
      />
      <section className="section">
        <div className="container">
          <ul className="chips">
            <li><Link className="chip" href="/treatments/">All</Link></li>
            {(taxonomies.treatment_category ?? []).map((item) => (
              <li key={item.id}>
                <Link className={`chip${item.id === term.id ? ' is-active' : ''}`} href={item.url}>
                  {item.name}
                </Link>
              </li>
            ))}
          </ul>
          <div className="treatments__grid">
            {categoryTreatments.map((treatment) => (
              <TreatmentCard key={treatment.id} treatment={treatment} />
            ))}
          </div>
          <p style={{ marginTop: 'var(--sp-xl)', textAlign: 'center' }}>
            <Link className="link-arrow" href="/treatments/">
              View all treatments
              <span aria-hidden="true">→</span>
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
