import type { Metadata } from 'next';
import Link from 'next/link';
import { CtaSection, PageHero, RichText } from '@/components/common';
import { beforeAfterCases } from '@/data';

const item = beforeAfterCases.find((entry) => entry.slug === 'acne-treatment-case-reference');

export const metadata: Metadata = {
  title: 'Acne Treatment: What to Expect | Ma Lumière',
  description:
    'An educational guide to acne treatment planning, timelines and realistic expectations at Ma Lumière in Mira Road East. No patient images or outcome claims.',
  alternates: { canonical: '/results/acne-treatment-case-reference/' },
  robots: { index: true, follow: true },
};

export default function ResultsPage() {
  if (!item) return null;

  return (
    <>
      <PageHero
        title={item.title}
        lead="Educational guidance on how acne treatment is planned — not a before-and-after claim."
        crumbs={[{ label: 'Home', url: '/' }, { label: 'Results', url: '/results/' }, { label: item.title }]}
        currentPath={item.path}
      />

      <section className="section">
        <div className="container container--narrow entry-content">
          <RichText html={item.content} className="" />
          <p>
            For individual advice, book a consultation and discuss your skin history, current routine and
            realistic goals with the clinician.
          </p>
          <div className="cta__actions">
            <Link className="btn btn--primary" href="/book-consultation/">Book a Consultation</Link>
            <Link className="btn btn--outline" href="/treatment/acne-acne-scars/">Explore acne treatment</Link>
          </div>
        </div>
      </section>

      <CtaSection />
    </>
  );
}
