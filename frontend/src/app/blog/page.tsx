import type { Metadata } from 'next';
import Link from 'next/link';
import { CtaSection, PageHero, SectionHead } from '@/components/common';
import Icon from '@/components/Icon';
import { pageBySlug, posts } from '@/data';

const page = pageBySlug.blog;

export const metadata: Metadata = {
  title: page?.seo.title ?? 'Blog | Ma Lumière',
  description: page?.seo.description,
  alternates: { canonical: page?.path ?? '/blog/' },
};

export default function BlogPage() {
  return (
    <>
      <PageHero
        title={page?.title ?? 'Blog'}
        lead="Practical guides to skin, hair and aesthetic care — written to help you ask better questions before treatment."
        crumbs={[{ label: 'Home', url: '/' }, { label: 'Blog' }]}
        currentPath="/blog/"
      />

      <section className="section">
        <div className="container">
          <SectionHead
            eyebrow="From the clinic"
            title="Notes on skin, treatment and care"
            lead="Clear, consultation-led guidance from Ma Lumière in Mira Road East."
          />
          <div className="posts-grid">
            {posts.map((post) => (
              <article className="card" key={post.id} data-reveal="up">
                <Link className="card__media" href={post.path} tabIndex={-1} aria-hidden="true">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/assets/images/hero.jpg" alt="" loading="lazy" decoding="async" />
                </Link>
                <div className="card__body">
                  <p className="post-card__meta">
                    <span>{post.dateLabel}</span>
                    <span>{post.readingTime} min read</span>
                  </p>
                  <h2 className="card__title post-card__title">
                    <Link href={post.path}>{post.title}</Link>
                  </h2>
                  <p className="card__excerpt">{post.excerpt}</p>
                  <p className="card__action">
                    <Link className="link-arrow" href={post.path}>
                      Read the guide
                      <Icon name="arrow-right" size={18} />
                    </Link>
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <CtaSection />
    </>
  );
}
