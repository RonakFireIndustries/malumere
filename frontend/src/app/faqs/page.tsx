import type { Metadata } from 'next';
import Link from 'next/link';
import { CtaSection, FaqList, PageHero } from '@/components/common';
import { faqs, pageBySlug, taxonomies } from '@/data';

const page = pageBySlug.faqs;
const topics = taxonomies.faq_topic ?? [];

export const metadata: Metadata = {
  title: page?.seo.title,
  description: page?.seo.description,
  alternates: { canonical: page?.path },
};

export default function FaqsPage() {
  const grouped = faqs.filter((faq) => faq.topics.length > 0);
  const ungrouped = faqs.filter((faq) => faq.topics.length === 0);

  return (
    <>
      <PageHero
        title={page?.title ?? 'FAQs'}
        lead="Common questions about consultations, treatments and care at Ma Lumi\u00e8re."
        crumbs={[{ label: 'Home', url: '/' }, { label: 'FAQs' }]}
        currentPath="/faqs/"
      />
      <section className="section">
        <div className="container">
          {topics.length > 0 && (
            <ul className="chips">
              {topics.map((topic) => (
                <li key={topic.id}>
                  <Link className="chip" href={`#topic-${topic.id}`}>{topic.name}</Link>
                </li>
              ))}
            </ul>
          )}

          {ungrouped.length > 0 && <FaqList items={ungrouped} />}

          {topics.map((topic) => (
            <div
              key={topic.id}
              id={`topic-${topic.id}`}
              style={{ scrollMarginTop: 'calc(var(--header-h) + 1rem)' }}
            >
              <h2 className="section__title" style={{ marginTop: 'var(--sp-2xl)' }}>{topic.name}</h2>
              <FaqList items={grouped.filter((faq) => faq.topics.some((item) => item.id === topic.id))} />
            </div>
          ))}
        </div>
      </section>
      <CtaSection />
    </>
  );
}
