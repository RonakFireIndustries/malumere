import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Icon from '@/components/Icon';
import {
  Breadcrumbs,
  CtaSection,
  RichText,
  TreatmentCard,
  TreatmentFaqList,
} from '@/components/common';
import { beforeAfterCases, treatmentBySlug, treatments } from '@/data';

interface Props {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return treatments.map((treatment) => ({ slug: treatment.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const treatment = treatmentBySlug[slug];
  if (!treatment) return {};
  return {
    title: treatment.seo.title || treatment.title,
    description: treatment.seo.description,
    alternates: { canonical: treatment.path },
  };
}

export default async function TreatmentPage({ params }: Props) {
  const { slug } = await params;
  const treatment = treatmentBySlug[slug];
  if (!treatment) notFound();

  const featured = treatment.image || treatment.imageFallback;
  const supporting = treatments
    .filter((item) => item.id !== treatment.id && (item.image || item.imageFallback))
    .slice(0, 2)
    .map((item) => item.image || item.imageFallback);
  if (!supporting.length) supporting.push(featured);

  const category = treatment.categories[0];
  const processSteps = treatment.process.split('\n').map((step) => step.trim()).filter(Boolean);
  const hasCare = Boolean(treatment.pre || treatment.post);
  const facts: [string, string][] = [];
  if (treatment.sessions) facts.push(['Sessions', treatment.sessions]);
  if (treatment.downtime) facts.push(['Downtime', treatment.downtime]);
  facts.push(['Consultation', 'By appointment']);

  const categoryIds = new Set(treatment.categories.map((term) => term.id));
  const relatedCases = beforeAfterCases.filter((item) =>
    item.categories.some((term) => categoryIds.has(term.id)),
  );

  return (
    <>
      <section className="td-hero">
        <div className="container">
          <div className="td-hero__grid">
            <div className="td-hero__body">
              <Breadcrumbs
                items={[
                  { label: 'Home', url: '/' },
                  { label: 'Treatments', url: '/treatments/' },
                  ...(category ? [{ label: category.name, url: category.url }] : []),
                  { label: treatment.title },
                ]}
                currentPath={treatment.path}
              />
              {category && <p className="td-hero__cat">{category.name}</p>}
              <h1 className="td-hero__title">{treatment.title}</h1>
              {treatment.short && <p className="td-hero__lead">{treatment.short}</p>}
              <div className="td-hero__actions">
                <Link className="btn btn--primary" href="/book-consultation/">Book a Consultation</Link>
                <Link className="btn btn--outline" href="#how-it-works">Explore the treatment</Link>
              </div>
              <dl className="td-hero__facts">
                {facts.map(([label, value]) => (
                  <div className="td-hero__fact" key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="td-hero__media" data-reveal="fade">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={featured} alt="" loading="eager" />
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="how-it-works">
        <div className="container td-layout">
          <div className="td-body">
            {(treatment.intro || treatment.content || treatment.overview) && (
              <div className="td-row td-row--media-left" data-reveal="fade">
                <div className="td-row__text">
                  {(treatment.intro || treatment.content) && (
                    <div className="entry-content td-intro">
                      {treatment.intro && <RichText html={treatment.intro} className="" />}
                      <RichText html={treatment.content} className="" />
                    </div>
                  )}
                  {treatment.overview && (
                    <section className="td-section">
                      <h2>How it works</h2>
                      <RichText html={treatment.overview} className="" />
                    </section>
                  )}
                </div>
                <figure className="td-row__media">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={supporting[0]} alt="" loading="lazy" />
                </figure>
              </div>
            )}

            {(treatment.suitable || treatment.concerns) && (
              <div className="td-row td-row--media-right" data-reveal="fade">
                <div className="td-row__text">
                  {treatment.suitable && (
                    <section className="td-section">
                      <h2>Who it is for</h2>
                      <RichText html={treatment.suitable} className="" />
                    </section>
                  )}
                  {treatment.concerns && (
                    <section className="td-section">
                      <h2>Concerns it addresses</h2>
                      <RichText html={treatment.concerns} className="" />
                    </section>
                  )}
                </div>
                <figure className="td-row__media">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={supporting[1] ?? supporting[0]} alt="" loading="lazy" />
                </figure>
              </div>
            )}

            {(processSteps.length > 0 || treatment.results) && (
              <div className="td-row td-row--media-left" data-reveal="fade">
                <div className="td-row__text">
                  {processSteps.length > 0 && (
                    <section className="td-section">
                      <h2>Treatment process</h2>
                      <div className="td-process">
                        <ol className="td-process__list">
                          {processSteps.map((step) => <li key={step}>{step}</li>)}
                        </ol>
                      </div>
                    </section>
                  )}
                  {treatment.results && (
                    <section className="td-section">
                      <h2>Expected results</h2>
                      <RichText html={treatment.results} className="" />
                    </section>
                  )}
                </div>
                <figure className="td-row__media">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={featured} alt="" loading="lazy" />
                </figure>
              </div>
            )}

            {hasCare && (
              <div className="td-care-band" data-reveal="fade">
                <section className="td-section">
                  <h2>Preparation &amp; aftercare</h2>
                  <div className="td-care">
                    {treatment.pre && (
                      <div className="td-care__card">
                        <h3>Before the treatment</h3>
                        <RichText html={treatment.pre} className="" />
                      </div>
                    )}
                    {treatment.post && (
                      <div className="td-care__card">
                        <h3>After the treatment</h3>
                        <RichText html={treatment.post} className="" />
                      </div>
                    )}
                  </div>
                </section>
              </div>
            )}
          </div>

          <aside className="td-aside" data-reveal="right">
            <div className="td-book">
              <p className="eyebrow">Your next step</p>
              <h2>Book a consultation</h2>
              <p>
                Every treatment begins with a private consultation, a skin assessment and a plan built
                around your goals.
              </p>
              <Link className="btn btn--primary btn--block" href="/book-consultation/">
                Book a Consultation
              </Link>
              <p><Link href="/skin-clinic-mira-bhayander/">Find our Mira Road clinic and directions</Link></p>
            </div>
            <div className="td-next">
              <h2>What happens next</h2>
              <ol className="td-next__list">
                <li>Consultation &amp; skin assessment</li>
                <li>A personalised treatment plan</li>
                <li>Treatment and follow-up</li>
              </ol>
            </div>
          </aside>
        </div>
      </section>

      {treatment.faqs.length > 0 && (
        <section className="section section--tint">
          <div className="container">
            <div className="section__head section__head--center">
              <p className="eyebrow">Good to know</p>
              <h2 className="section__title">Questions about this treatment</h2>
            </div>
            <TreatmentFaqList items={treatment.faqs} />
          </div>
        </section>
      )}

      {relatedCases.length > 0 && (
        <section className="section results">
          <div className="container">
            <div className="section__head section__head--center">
              <p className="eyebrow">Before &amp; after</p>
              <h2 className="section__title">Real results</h2>
            </div>
            <div className="results__grid">
              {relatedCases.map((item) => (
                <Link key={item.id} href={item.path} className="ba-card" data-reveal="up">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.before || item.after} alt={item.treatment || item.title} />
                  <figcaption className="ba-card__foot">
                    <h3 className="ba-card__title">{item.treatment || item.title}</h3>
                  </figcaption>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section section--tint">
        <div className="container">
          <div className="section__head section__head--center">
            <p className="eyebrow">Keep exploring</p>
            <h2 className="section__title">Related treatments</h2>
          </div>
          <div className="treatments__grid">
            {treatments
              .filter((item) => item.id !== treatment.id)
              .slice(0, 3)
              .map((item) => <TreatmentCard key={item.id} treatment={item} />)}
          </div>
        </div>
      </section>

      <CtaSection />
    </>
  );
}
